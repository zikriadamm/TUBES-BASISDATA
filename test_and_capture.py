import os
import re
import subprocess
import urllib.request
import urllib.parse
import http.cookiejar

BASE_URL = "http://127.0.0.1:8085"
EDGE_EXE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
SS_DIR = r"D:\Tugas semester 3\DB\TUGAS_BESAR_SI_HALTE_PALU\screenshots"
CSS_PATH = r"D:\Tugas semester 3\DB\TUGAS_BESAR_SI_HALTE_PALU\web\assets\style.css"
os.makedirs(SS_DIR, exist_ok=True)

cj = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

def fetch(path, data=None):
    url = BASE_URL + path
    if data is not None:
        encoded = urllib.parse.urlencode(data).encode("utf-8")
        req = urllib.request.Request(url, data=encoded, method="POST")
    else:
        req = urllib.request.Request(url, method="GET")
    with opener.open(req, timeout=10) as resp:
        return resp.status, resp.geturl(), resp.read().decode("utf-8", errors="replace")

def extract_csrf(html):
    m = re.search(r'name="csrf_token"\s+value="([a-f0-9]+)"', html)
    assert m, "CSRF token not found!"
    return m.group(1)

print("=== 1. TEST HALAMAN PUBLIK ===")
st, url, html_index = fetch("/index.php")
assert st == 200 and "Halte Kampus UNTAD Tondo" in html_index, "Public index failed"
print("GET /index.php -> 200 OK")

print("=== 2. TEST LOGIN ADMIN ===")
st, url, html_login = fetch("/login.php")
assert st == 200
csrf = extract_csrf(html_login)
st, url, html_dash = fetch("/login.php", {"csrf_token": csrf, "username": "admin", "password": "admin123"})
assert st == 200 and "Dashboard Operasional Trans Palu" in html_dash, "Admin login failed"
print("POST /login.php -> 200 OK (Dashboard loaded)")

print("=== 3. TEST SEMUA HALAMAN ADMIN & EXPORT CSV ===")
pages = [
    ("ss_01_papan_halte_publik.png", "/index.php"),
    ("ss_02_login_admin.png", "/login.php"),
    ("ss_03_dashboard_admin.png", "/admin/dashboard.php"),
    ("ss_04_crud_halte.png", "/admin/halte.php"),
    ("ss_05_rute_halte.png", "/admin/rute_halte.php"),
    ("ss_06_jadwal_perjalanan.png", "/admin/jadwal.php"),
    ("ss_07_log_kedatangan.png", "/admin/log_kedatangan.php"),
    ("ss_08_laporan_otp.png", "/admin/laporan.php"),
]

# Verify other CRUD pages return 200 too
for p in ["/admin/koridor.php", "/admin/armada.php", "/admin/sopir.php"]:
    s, _, _ = fetch(p)
    assert s == 200, f"{p} failed"
    print(f"GET {p} -> 200 OK")

# Verify CSV export
s, _, csv_text = fetch("/admin/export_csv.php")
assert s == 200 and "Kode Koridor" in csv_text, "CSV export failed"
print(f"GET /admin/export_csv.php -> 200 OK ({len(csv_text.splitlines())} lines)")

print("=== 4. TEST STORED PROCEDURE & TRIGGER VIA WEB ===")
_, _, html_jadwal = fetch("/admin/jadwal.php")
csrf_j = extract_csrf(html_jadwal)
# Create temporary jadwal on Koridor 1 (6 halte)
_, _, html_after_create = fetch("/admin/jadwal.php", {
    "csrf_token": csrf_j,
    "action": "create",
    "id_koridor": "1",
    "id_bus": "1",
    "id_sopir": "1",
    "tanggal_operasi": "2026-12-13",
    "jam_berangkat": "15:00",
    "status_perjalanan": "Berjalan",
})
assert "sp_generate_log_jadwal otomatis menghasilkan 6 rencana kedatangan" in html_after_create, "SP message missing!"
print("Stored Procedure test PASSED (6 log_kedatangan generated)")

# Find newly created jadwal id
m_id = re.search(r"Jadwal perjalanan #(\d+) berhasil dibuat", html_after_create)
new_jadwal_id = m_id.group(1)

# Open log_kedatangan for that jadwal and trigger "Tiba Sekarang"
_, _, html_log = fetch(f"/admin/log_kedatangan.php?id_jadwal={new_jadwal_id}")
m_log = re.search(r'name="id_log"\s+value="(\d+)"', html_log)
assert m_log, "id_log not found!"
test_log_id = m_log.group(1)
csrf_l = extract_csrf(html_log)

_, _, html_after_tiba = fetch("/admin/log_kedatangan.php", {
    "csrf_token": csrf_l,
    "action": "arrive_now",
    "id_log": test_log_id,
    "redirect_jadwal": new_jadwal_id,
})
assert "Trigger MySQL otomatis menghitung selisih menit" in html_after_tiba, "Trigger update failed!"
print("Trigger test PASSED (Tiba Sekarang computed selisih_menit & status_ketepatan)")

# Clean up test jadwal so seed data remains clean
csrf_del = extract_csrf(html_after_create)
fetch("/admin/jadwal.php", {
    "csrf_token": csrf_del,
    "action": "delete",
    "id_jadwal": new_jadwal_id,
})
print(f"Cleanup test jadwal #{new_jadwal_id} PASSED")

print("=== 5. CAPTURE SCREENSHOTS VIA MSEDGE HEADLESS ===")
with open(CSS_PATH, "r", encoding="utf-8") as f:
    css_content = f.read()

tmp_html = os.path.join(SS_DIR, "_tmp_render.html")
for fname, route in pages:
    out_png = os.path.join(SS_DIR, fname)
    if route in ("/index.php", "/login.php"):
        target_url = BASE_URL + route
    else:
        _, _, page_html = fetch(route)
        # Inline CSS so file:// renders identically
        inlined = re.sub(
            r'<link\s+rel="stylesheet"\s+href="[^"]+">',
            f"<style>{css_content}</style>",
            page_html,
        )
        with open(tmp_html, "w", encoding="utf-8") as f:
            f.write(inlined)
        target_url = "file:///" + tmp_html.replace("\\", "/")

    cmd = [
        EDGE_EXE,
        "--headless",
        "--disable-gpu",
        "--window-size=1366,860",
        f"--screenshot={out_png}",
        target_url,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"Captured {fname}")

if os.path.exists(tmp_html):
    os.remove(tmp_html)
print("ALL TESTS & SCREENSHOTS COMPLETED!")
