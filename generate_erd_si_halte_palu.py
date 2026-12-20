import os
from PIL import Image, ImageDraw, ImageFont

OUT_PATH = r"D:\Tugas semester 3\DB\TUGAS_BESAR_SI_HALTE_PALU\diagrams\erd_si_halte_palu.png"
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)

W, H = 2200, 1480
BG = "#FFFFFF"
BORDER = "#1E293B"
HEADER_MASTER = "#0F4C81"
HEADER_ASSOC = "#0369A1"
HEADER_TRANS = "#0F766E"
HEADER_AUTH = "#475569"
ROW_ALT = "#F8FAFC"
LINE_COLOR = "#334155"
PK_COLOR = "#B45309"
FK_COLOR = "#0369A1"
UK_COLOR = "#6D28D9"
TEXT_COLOR = "#0F172A"
MUTED_COLOR = "#475569"

def load_font(size, bold=False):
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
    ]
    for c in candidates:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()

FONT_TITLE = load_font(30, bold=True)
FONT_SUB = load_font(18, bold=False)
FONT_HDR = load_font(20, bold=True)
FONT_ROW = load_font(16, bold=False)
FONT_KEY = load_font(14, bold=True)
FONT_CARD = load_font(16, bold=True)

TABLES = {
    "admin": {
        "x": 60, "y": 130, "w": 410, "hdr": HEADER_AUTH,
        "cols": [
            ("PK", "id_admin", "INT UNSIGNED"),
            ("UK", "username", "VARCHAR(40)"),
            ("", "password_hash", "VARCHAR(255)"),
            ("", "nama_lengkap", "VARCHAR(80)"),
            ("", "dibuat_pada", "TIMESTAMP"),
        ]
    },
    "koridor": {
        "x": 60, "y": 430, "w": 430, "hdr": HEADER_MASTER,
        "cols": [
            ("PK", "id_koridor", "INT UNSIGNED"),
            ("UK", "kode_koridor", "VARCHAR(10)"),
            ("", "nama_koridor", "VARCHAR(120)"),
            ("", "titik_awal", "VARCHAR(100)"),
            ("", "titik_akhir", "VARCHAR(100)"),
            ("", "tarif_rp", "INT UNSIGNED"),
            ("", "status_koridor", "ENUM"),
        ]
    },
    "rute_halte": {
        "x": 620, "y": 140, "w": 460, "hdr": HEADER_ASSOC,
        "cols": [
            ("PK", "id_rute_halte", "INT UNSIGNED"),
            ("FK", "id_koridor", "INT UNSIGNED"),
            ("FK", "id_halte", "INT UNSIGNED"),
            ("", "urutan_halte", "TINYINT UNSIGNED"),
            ("", "estimasi_menit_dari_awal", "SMALLINT UNSIGNED"),
        ]
    },
    "halte": {
        "x": 1640, "y": 140, "w": 490, "hdr": HEADER_MASTER,
        "cols": [
            ("PK", "id_halte", "INT UNSIGNED"),
            ("UK", "kode_halte", "VARCHAR(10)"),
            ("", "nama_halte", "VARCHAR(100)"),
            ("", "alamat", "VARCHAR(180)"),
            ("", "kecamatan", "VARCHAR(60)"),
            ("", "fasilitas", "VARCHAR(180)"),
            ("", "status_halte", "ENUM"),
        ]
    },
    "armada_bus": {
        "x": 60, "y": 820, "w": 430, "hdr": HEADER_MASTER,
        "cols": [
            ("PK", "id_bus", "INT UNSIGNED"),
            ("UK", "no_polisi", "VARCHAR(15)"),
            ("UK", "kode_lambung", "VARCHAR(15)"),
            ("", "kapasitas", "TINYINT UNSIGNED"),
            ("", "tahun_operasi", "YEAR"),
            ("", "status_bus", "ENUM"),
        ]
    },
    "sopir": {
        "x": 60, "y": 1140, "w": 430, "hdr": HEADER_MASTER,
        "cols": [
            ("PK", "id_sopir", "INT UNSIGNED"),
            ("UK", "no_sim", "VARCHAR(25)"),
            ("", "nama_sopir", "VARCHAR(80)"),
            ("", "no_hp", "VARCHAR(20)"),
            ("", "status_sopir", "ENUM"),
        ]
    },
    "jadwal_perjalanan": {
        "x": 760, "y": 760, "w": 490, "hdr": HEADER_TRANS,
        "cols": [
            ("PK", "id_jadwal", "INT UNSIGNED"),
            ("FK", "id_koridor", "INT UNSIGNED"),
            ("FK", "id_bus", "INT UNSIGNED"),
            ("FK", "id_sopir", "INT UNSIGNED"),
            ("", "tanggal_operasi", "DATE"),
            ("", "jam_berangkat", "TIME"),
            ("", "status_perjalanan", "ENUM"),
        ]
    },
    "log_kedatangan": {
        "x": 1560, "y": 760, "w": 570, "hdr": HEADER_TRANS,
        "cols": [
            ("PK", "id_log", "INT UNSIGNED"),
            ("FK", "id_jadwal", "INT UNSIGNED"),
            ("FK", "id_halte", "INT UNSIGNED"),
            ("", "waktu_rencana", "DATETIME"),
            ("", "waktu_aktual", "DATETIME NULL"),
            ("", "selisih_menit", "INT NULL"),
            ("", "status_ketepatan", "ENUM"),
            ("", "catatan", "VARCHAR(200)"),
        ]
    },
}

HDR_H = 44
ROW_H = 34

img = Image.new("RGB", (W, H), BG)
draw = ImageDraw.Draw(img)

# Title
draw.text((60, 28), "ENTITY RELATIONSHIP DIAGRAM (ERD) — DATABASE si_halte_palu (3NF)", fill=TEXT_COLOR, font=FONT_TITLE)
draw.text((60, 68), "Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu (MySQL 8.0 / InnoDB)", fill=MUTED_COLOR, font=FONT_SUB)

# Compute boxes
boxes = {}
for name, t in TABLES.items():
    x, y, w = t["x"], t["y"], t["w"]
    h = HDR_H + len(t["cols"]) * ROW_H + 8
    boxes[name] = (x, y, x + w, y + h)

def draw_ortho(pts, label_start="", label_end="", start_off=(0, 0), end_off=(0, 0)):
    for i in range(len(pts) - 1):
        draw.line([pts[i], pts[i + 1]], fill=LINE_COLOR, width=3)
    # Draw small dots at endpoints
    for p in (pts[0], pts[-1]):
        draw.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], fill=LINE_COLOR)
    if label_start:
        draw.text((pts[0][0] + start_off[0], pts[0][1] + start_off[1]), label_start, fill=HEADER_MASTER, font=FONT_CARD)
    if label_end:
        draw.text((pts[-1][0] + end_off[0], pts[-1][1] + end_off[1]), label_end, fill=HEADER_MASTER, font=FONT_CARD)

# Draw relationships behind tables
# 1. koridor (right) -> rute_halte (left)
kb = boxes["koridor"]
rb = boxes["rute_halte"]
draw_ortho(
    [(kb[2], kb[1] + 75), (540, kb[1] + 75), (540, rb[1] + 95), (rb[0], rb[1] + 95)],
    "1", "N", (10, -24), (-22, -24)
)

# 2. halte (left) -> rute_halte (right)
hb = boxes["halte"]
draw_ortho(
    [(hb[0], hb[1] + 75), (rb[2], hb[1] + 75)],
    "1", "N", (-24, -24), (10, -24)
)

# 3. koridor (right) -> jadwal_perjalanan (left)
jb = boxes["jadwal_perjalanan"]
draw_ortho(
    [(kb[2], kb[1] + 180), (620, kb[1] + 180), (620, jb[1] + 95), (jb[0], jb[1] + 95)],
    "1", "N", (10, -24), (-22, -24)
)

# 4. armada_bus (right) -> jadwal_perjalanan (left)
ab = boxes["armada_bus"]
draw_ortho(
    [(ab[2], ab[1] + 85), (660, ab[1] + 85), (660, jb[1] + 130), (jb[0], jb[1] + 130)],
    "1", "N", (10, -24), (-22, -24)
)

# 5. sopir (right) -> jadwal_perjalanan (left)
sb = boxes["sopir"]
draw_ortho(
    [(sb[2], sb[1] + 85), (700, sb[1] + 85), (700, jb[1] + 165), (jb[0], jb[1] + 165)],
    "1", "N", (10, -24), (-22, -24)
)

# 6. jadwal_perjalanan (right) -> log_kedatangan (left)
lb = boxes["log_kedatangan"]
draw_ortho(
    [(jb[2], jb[1] + 95), (lb[0], lb[1] + 95)],
    "1", "N", (12, -24), (-24, -24)
)

# 7. halte (bottom) -> log_kedatangan (top)
draw_ortho(
    [(hb[0] + 245, hb[3]), (hb[0] + 245, lb[1])],
    "1", "N", (10, 8), (10, -28)
)

# Draw tables
for name, t in TABLES.items():
    x1, y1, x2, y2 = boxes[name]
    # Shadow
    draw.rectangle([x1 + 4, y1 + 4, x2 + 4, y2 + 4], fill="#E2E8F0")
    # Body
    draw.rectangle([x1, y1, x2, y2], fill="#FFFFFF", outline=BORDER, width=2)
    # Header
    draw.rectangle([x1, y1, x2, y1 + HDR_H], fill=t["hdr"], outline=BORDER, width=2)
    draw.text((x1 + 14, y1 + 10), name, fill="#FFFFFF", font=FONT_HDR)

    for idx, (key, col, dtype) in enumerate(t["cols"]):
        ry = y1 + HDR_H + idx * ROW_H
        if idx % 2 == 1:
            draw.rectangle([x1 + 2, ry, x2 - 2, ry + ROW_H], fill=ROW_ALT)
        if key:
            kcolor = PK_COLOR if key == "PK" else (FK_COLOR if key == "FK" else UK_COLOR)
            draw.text((x1 + 12, ry + 8), key, fill=kcolor, font=FONT_KEY)
        draw.text((x1 + 52, ry + 7), col, fill=TEXT_COLOR, font=FONT_ROW)
        # Right-align dtype
        bbox = draw.textbbox((0, 0), dtype, font=FONT_KEY)
        tw = bbox[2] - bbox[0]
        draw.text((x2 - tw - 12, ry + 9), dtype, fill=MUTED_COLOR, font=FONT_KEY)

# Legend box
lx, ly = 1140, 400
draw.rectangle([lx, ly, lx + 460, ly + 170], fill="#F8FAFC", outline="#CBD5E1", width=2)
draw.text((lx + 16, ly + 12), "Keterangan & Fitur Basis Data:", fill=TEXT_COLOR, font=FONT_HDR)
draw.text((lx + 16, ly + 46), "PK = Primary Key   |   FK = Foreign Key   |   UK = Unique Key", fill=MUTED_COLOR, font=FONT_ROW)
draw.text((lx + 16, ly + 76), "1 : N = Satu ke Banyak   |   M : N via tabel rute_halte", fill=MUTED_COLOR, font=FONT_ROW)
draw.text((lx + 16, ly + 106), "Trigger: trg_log_kedatangan_bi, trg_log_kedatangan_bu", fill=HEADER_TRANS, font=FONT_ROW)
draw.text((lx + 16, ly + 134), "Procedure: sp_generate_log_jadwal  |  Views: 3 View", fill=HEADER_MASTER, font=FONT_ROW)

img.save(OUT_PATH, "PNG")
print("Saved ERD to:", OUT_PATH)
