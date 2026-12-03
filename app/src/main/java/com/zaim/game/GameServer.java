package com.zaim.game;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

/** خادم HTTP صغير بدون مكتبات خارجية: يحمل غرف اللعب ويمرّر الرسائل بين الأجهزة على الشبكة المحلية (لا يحتاج إنترنت). */
public class GameServer {
    public static final int PORT = 8765;
    private ServerSocket server;
    private volatile boolean running;
    private final ExecutorService pool = Executors.newCachedThreadPool();

    private static class Dev { String id, name; long seen; }
    private static class Msg { int seq; String from, to, data, kind; }
    private static class Room {
        String id, game, hostId; boolean started, closed;
        final LinkedHashMap<String, String> players = new LinkedHashMap<>(); // id -> name
        final List<Msg> msgs = new ArrayList<>(); int seq = 0;
    }
    private final Map<String, Dev> devices = new ConcurrentHashMap<>();
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();

    public synchronized void start() throws IOException {
        if (running) return;
        server = new ServerSocket();
        server.setReuseAddress(true);
        server.bind(new InetSocketAddress(PORT));
        running = true;
        Thread t = new Thread(() -> {
            while (running) {
                try { final Socket s = server.accept(); pool.execute(() -> handle(s)); }
                catch (IOException e) { if (running) { try { Thread.sleep(50); } catch (InterruptedException ignored) {} } }
            }
        }, "game-server");
        t.setDaemon(true); t.start();
    }
    public synchronized void stop() {
        running = false;
        try { if (server != null) server.close(); } catch (IOException ignored) {}
        rooms.clear(); devices.clear();
    }
    public boolean isRunning() { return running; }

    private void handle(Socket s) {
        try {
            s.setSoTimeout(5000);
            InputStream in = new BufferedInputStream(s.getInputStream());
            String line = readLine(in);
            if (line == null || line.isEmpty()) { s.close(); return; }
            String[] parts = line.split(" ");
            String method = parts[0], target = parts.length > 1 ? parts[1] : "/";
            int contentLength = 0; String h;
            while ((h = readLine(in)) != null && !h.isEmpty()) {
                int c = h.indexOf(':');
                if (c > 0 && h.substring(0, c).trim().equalsIgnoreCase("content-length")) contentLength = Integer.parseInt(h.substring(c + 1).trim());
            }
            byte[] body = new byte[Math.min(contentLength, 2_000_000)];
            int read = 0; while (read < body.length) { int r = in.read(body, read, body.length - read); if (r < 0) break; read += r; }
            String bodyStr = new String(body, 0, read, StandardCharsets.UTF_8);
            String path = target, query = "";
            int q = target.indexOf('?'); if (q >= 0) { path = target.substring(0, q); query = target.substring(q + 1); }
            Map<String, String> p = parseQuery(query);
            String resp;
            int code = 200;
            if (method.equals("OPTIONS")) resp = "{}";
            else { try { resp = route(path, p, bodyStr); } catch (Exception e) { code = 500; resp = "{\"error\":" + js(String.valueOf(e)) + "}"; } }
            byte[] out = resp.getBytes(StandardCharsets.UTF_8);
            String head = "HTTP/1.1 " + code + " OK\r\nContent-Type: application/json; charset=utf-8\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: " + out.length + "\r\n\r\n";
            OutputStream os = s.getOutputStream(); os.write(head.getBytes(StandardCharsets.UTF_8)); os.write(out); os.flush();
            s.close();
        } catch (Exception e) { try { s.close(); } catch (IOException ignored) {} }
    }

    private String route(String path, Map<String, String> p, String body) {
        long now = System.currentTimeMillis();
        switch (path) {
            case "/ping": return "{\"ok\":true}";
            case "/hello": {
                String id = p.get("id"); if (id == null) return "{}";
                Dev d = devices.get(id); if (d == null) { d = new Dev(); d.id = id; devices.put(id, d); }
                d.name = p.getOrDefault("name", "جهاز"); d.seen = now; return "{\"ok\":true}";
            }
            case "/devices": {
                StringBuilder sb = new StringBuilder("["); boolean first = true;
                for (Dev d : devices.values()) {
                    if (now - d.seen > 9000) continue;
                    if (!first) sb.append(','); first = false;
                    sb.append("{\"id\":").append(js(d.id)).append(",\"name\":").append(js(d.name)).append('}');
                }
                return sb.append(']').toString();
            }
            case "/rooms": {
                StringBuilder sb = new StringBuilder("["); boolean first = true;
                for (Room r : rooms.values()) {
                    if (r.closed) continue;
                    if (!first) sb.append(','); first = false;
                    sb.append("{\"room\":").append(js(r.id)).append(",\"game\":").append(js(r.game)).append(",\"host\":").append(js(r.players.getOrDefault(r.hostId, ""))).append(",\"count\":").append(r.players.size()).append(",\"started\":").append(r.started).append('}');
                }
                return sb.append(']').toString();
            }
            case "/room/create": {
                String id = p.get("id"); Room r = new Room(); r.id = id; r.hostId = id; r.game = p.getOrDefault("game", "");
                r.players.put(id, p.getOrDefault("name", "المضيف")); rooms.put(id, r); return "{\"room\":" + js(id) + "}";
            }
            case "/room/join": {
                Room r = rooms.get(p.get("room")); if (r == null || r.closed) return "{\"error\":\"الغرفة غير موجودة\"}";
                synchronized (r) {
                    if (r.started && !r.players.containsKey(p.get("id"))) return "{\"error\":\"اللعبة بدأت بالفعل\"}";
                    if (r.players.size() >= 8 && !r.players.containsKey(p.get("id"))) return "{\"error\":\"الغرفة ممتلئة\"}";
                    r.players.put(p.get("id"), p.getOrDefault("name", "لاعب"));
                }
                return "{\"ok\":true}";
            }
            case "/room/leave": {
                Room r = rooms.get(p.get("room")); if (r == null) return "{}";
                synchronized (r) { if (p.get("id").equals(r.hostId)) { r.closed = true; rooms.remove(r.id); } else r.players.remove(p.get("id")); }
                return "{\"ok\":true}";
            }
            case "/room/start": { Room r = rooms.get(p.get("room")); if (r != null) r.started = true; return "{\"ok\":true}"; }
            case "/send": {
                Room r = rooms.get(p.get("room")); if (r == null) return "{\"error\":\"closed\"}";
                synchronized (r) { Msg m = new Msg(); m.seq = ++r.seq; m.from = p.get("from"); m.to = p.getOrDefault("to", "all"); m.data = body.isEmpty() ? "null" : body; m.kind = p.getOrDefault("kind", ""); if (!m.kind.isEmpty()) { final Msg nm = m; r.msgs.removeIf(o -> o.kind.equals(nm.kind) && o.to.equals(nm.to)); } r.msgs.add(m); if (r.msgs.size() > 400) r.msgs.subList(0, 200).clear(); }
                return "{\"ok\":true}";
            }
            case "/poll": {
                Room r = rooms.get(p.get("room"));
                if (r == null) return "{\"closed\":true,\"players\":[],\"msgs\":[],\"seq\":0}";
                String me = p.get("id"); int since = 0; try { since = Integer.parseInt(p.getOrDefault("since", "0")); } catch (Exception ignored) {}
                Dev d = devices.get(me); if (d != null) d.seen = now;
                StringBuilder sb = new StringBuilder();
                synchronized (r) {
                    sb.append("{\"closed\":").append(r.closed).append(",\"started\":").append(r.started).append(",\"host\":").append(js(r.hostId)).append(",\"seq\":").append(r.seq).append(",\"players\":[");
                    boolean f = true; for (Map.Entry<String, String> e : r.players.entrySet()) { if (!f) sb.append(','); f = false; sb.append("{\"id\":").append(js(e.getKey())).append(",\"name\":").append(js(e.getValue())).append('}'); }
                    sb.append("],\"msgs\":[");
                    f = true; for (Msg m : r.msgs) { if (m.seq <= since) continue; if (!m.to.equals("all") && !m.to.equals(me)) continue; if (!f) sb.append(','); f = false; sb.append("{\"seq\":").append(m.seq).append(",\"from\":").append(js(m.from)).append(",\"data\":").append(m.data).append('}'); }
                    sb.append("]}");
                }
                return sb.toString();
            }
        }
        return "{\"error\":\"unknown\"}";
    }

    static String js(String s) {
        if (s == null) return "null";
        StringBuilder sb = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) { case '"': sb.append("\\\""); break; case '\\': sb.append("\\\\"); break; case '\n': sb.append("\\n"); break; case '\r': break; case '\t': sb.append(' '); break;
                default: if (c < 32) sb.append(' '); else sb.append(c); }
        }
        return sb.append('"').toString();
    }
    private static Map<String, String> parseQuery(String q) {
        Map<String, String> m = new HashMap<>();
        if (q == null || q.isEmpty()) return m;
        for (String kv : q.split("&")) {
            int i = kv.indexOf('='); String k = i < 0 ? kv : kv.substring(0, i), v = i < 0 ? "" : kv.substring(i + 1);
            try { m.put(URLDecoder.decode(k, "UTF-8"), URLDecoder.decode(v, "UTF-8")); } catch (Exception ignored) {}
        }
        return m;
    }
    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream bo = new ByteArrayOutputStream(); int c;
        while ((c = in.read()) >= 0) { if (c == '\n') break; if (c != '\r') bo.write(c); }
        if (c < 0 && bo.size() == 0) return null;
        return bo.toString("UTF-8");
    }
}
