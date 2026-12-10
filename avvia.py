import http.server
import socketserver
import webbrowser
import threading

PORT = 8000
Handler = http.server.SimpleHTTPRequestHandler

def open_browser():
    webbrowser.open(f"http://localhost:{PORT}/index.html")

with socketserver.TCPServer(("", PORT), Handler) as httpd:
    print(f"Server VR attivo su http://localhost:{PORT}")
    threading.Timer(1.0, open_browser).start()
    httpd.serve_forever()