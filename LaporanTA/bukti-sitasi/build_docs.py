# -*- coding: utf-8 -*-
"""Membangun Bab I dan lampiran bukti sitasi (jurnal nasional Indonesia)."""
import os
import re
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, "screenshots-id")
OUT_BUKTI = os.path.join(HERE, "..", "Lampiran-Bukti-Sitasi-BAB-I.docx")

FONT = "Aptos"

REFS = [
    {
        "no": 1,
        "authors": "J. J. Erizo",
        "short": "Erizo",
        "year": "2025",
        "title": "AI-Augmented Code Generation",
        "venue": "Jurnal Sistem Informasi dan Teknik Informatika (JAFOTIK), vol. 3, no. 1",
        "doi": "10.70356/jafotik.v3i1.53",
        "pages": "hlm. 19 (PDF hlm. 1)",
        "shot": "02_erizo2025.png",
        "quote": "While these tools significantly speed up development, they also introduce challenges such as security risks, computational costs, and the need for human oversight.",
        "paraphrase": "Asisten kode berbasis AI seperti GitHub Copilot dan OpenAI Codex mempercepat pengembangan perangkat lunak, tetapi juga menghadirkan risiko keamanan, biaya komputasi, dan kebutuhan akan pengawasan manusia [1].",
        "ieee": "J. J. Erizo, \u201cAI-augmented code generation,\u201d Jurnal Sistem Informasi dan Teknik Informatika (JAFOTIK), vol. 3, no. 1, pp. 19\u201324, Feb. 2025, doi: 10.70356/jafotik.v3i1.53.",
        "ris": "TY  - JOUR\nTI  - AI-Augmented Code Generation\nAU  - Erizo, Juan Jacob\nPY  - 2025\nJO  - Jurnal Sistem Informasi dan Teknik Informatika (JAFOTIK)\nVL  - 3\nIS  - 1\nSP  - 19\nEP  - 24\nDO  - 10.70356/jafotik.v3i1.53\nER  - ",
    },
    {
        "no": 2,
        "authors": "H. B. D. Pane dan Kasmawi",
        "short": "Pane & Kasmawi",
        "year": "2025",
        "title": "Penerapan Metode Secure Software Development Life Cycle pada Website Usaha Mikro Kecil dan Menengah \u201cSultan Kreatif\u201d",
        "venue": "Jurnal Teknik Industri Terintegrasi, vol. 8, no. 4",
        "doi": "10.31004/jutin.v8i4.48903",
        "pages": "hlm. 3892 (PDF hlm. 2)",
        "shot": "01_pane2025.png",
        "quote": "SSDLC merupakan metodologi pengembangan software yang berfokus pada keamanan sejak awal proses pengembangan.",
        "paraphrase": "Secure Software Development Life Cycle (SSDLC) merupakan metodologi pengembangan perangkat lunak yang berfokus pada keamanan sejak awal proses pengembangan, bukan pada tahap akhir [2].",
        "ieee": "H. B. D. Pane dan Kasmawi, \u201cPenerapan metode secure software development life cycle pada website usaha mikro kecil dan menengah \u2018Sultan Kreatif\u2019,\u201d Jurnal Teknik Industri Terintegrasi, vol. 8, no. 4, pp. 3890\u20133897, 2025, doi: 10.31004/jutin.v8i4.48903.",
        "ris": "TY  - JOUR\nTI  - Penerapan Metode Secure Software Development Life Cycle pada Website Usaha Mikro Kecil dan Menengah Sultan Kreatif\nAU  - Pane, Hadit Billa Darma\nAU  - Kasmawi\nPY  - 2025\nJO  - Jurnal Teknik Industri Terintegrasi\nVL  - 8\nIS  - 4\nSP  - 3890\nEP  - 3897\nDO  - 10.31004/jutin.v8i4.48903\nER  - ",
    },
    {
        "no": 3,
        "authors": "N. F. Saragih, R. Tamalawe, dan I. M. Sarkis",
        "short": "Saragih dkk.",
        "year": "2023",
        "title": "Analisis dan Implementasi Secure Code pada Pengembangan Sistem Keamanan Website Fikom-Methodist.com menggunakan Penetration Testing dan OWASP ZAP",
        "venue": "Jurnal Times, vol. 12, no. 1",
        "doi": "10.51351/jtm.12.1.2023690",
        "pages": "hlm. 28 (PDF hlm. 1)",
        "shot": "03_saragih2023.png",
        "quote": "Penelitian diawali dengan melakukan assessment menggunakan Tools Owasp Zap untuk mendeteksi kerentanan celah CSRF.",
        "paraphrase": "Pada kasus website fakultas yang pernah diserang, pengujian dilakukan dengan OWASP ZAP untuk mendeteksi celah CSRF, lalu celah tersebut ditutup melalui penerapan secure code [3].",
        "ieee": "N. F. Saragih, R. Tamalawe, dan I. M. Sarkis, \u201cAnalisis dan implementasi secure code pada pengembangan sistem keamanan website Fikom-Methodist.com menggunakan penetration testing dan OWASP ZAP,\u201d Jurnal Times, vol. 12, no. 1, pp. 28\u201339, 2023, doi: 10.51351/jtm.12.1.2023690.",
        "ris": "TY  - JOUR\nTI  - Analisis dan Implementasi Secure Code pada Pengembangan Sistem Keamanan Website Fikom-Methodist.com menggunakan Penetration Testing dan OWASP ZAP\nAU  - Saragih, Naikson Fandier\nAU  - Tamalawe, Reinhard\nAU  - Sarkis, Indra M.\nPY  - 2023\nJO  - Jurnal Times\nVL  - 12\nIS  - 1\nSP  - 28\nEP  - 39\nDO  - 10.51351/jtm.12.1.2023690\nER  - ",
    },
    {
        "no": 4,
        "authors": "A. W. Utomo, W. Ghozi, dan C. Umam",
        "short": "Utomo dkk.",
        "year": "2025",
        "title": "Analisis Tripartit Keamanan Docker: Evaluasi Metode Deteksi Kerentanan, Registry, dan Layanan",
        "venue": "Jurnal Algoritma, vol. 22, no. 2",
        "doi": "10.33364/algoritma/v.22-2.2983",
        "pages": "hlm. 2122 (PDF hlm. 1)",
        "shot": "08_utomo2025.png",
        "quote": "Penelitian ini mengevaluasi efektivitas tiga metode pemindaian kerentanan pada image Docker",
        "paraphrase": "Pemindaian kerentanan image Docker dapat dilakukan secara langsung maupun melalui SBOM, dan studi tersebut memakai Trivy serta Grype untuk membandingkan efektivitas ketiga metode pemindaian [4].",
        "ieee": "A. W. Utomo, W. Ghozi, dan C. Umam, \u201cAnalisis tripartit keamanan Docker: Evaluasi metode deteksi kerentanan, registry, dan layanan,\u201d Jurnal Algoritma, vol. 22, no. 2, pp. 2122\u20132133, 2025, doi: 10.33364/algoritma/v.22-2.2983.",
        "ris": "TY  - JOUR\nTI  - Analisis Tripartit Keamanan Docker: Evaluasi Metode Deteksi Kerentanan, Registry, dan Layanan\nAU  - Utomo, Arya Widyanto\nAU  - Ghozi, Wildanil\nAU  - Umam, Chaerul\nPY  - 2025\nJO  - Jurnal Algoritma\nVL  - 22\nIS  - 2\nSP  - 2122\nEP  - 2133\nDO  - 10.33364/algoritma/v.22-2.2983\nER  - ",
    },
    {
        "no": 5,
        "authors": "A. F. Rahmawati dan Y. A. Susetyo",
        "short": "Rahmawati & Susetyo",
        "year": "2023",
        "title": "Analisis Quality Code menggunakan SonarQube dalam Suatu Aplikasi Berbasis Laravel",
        "venue": "IT-Explore: Jurnal Penerapan Teknologi Informasi dan Komunikasi, vol. 2, no. 2",
        "doi": "10.24246/itexplore.v2i2.2023.pp99-103",
        "pages": "hlm. 90 (PDF hlm. 2)",
        "shot": "06_rahmawati2023.png",
        "quote": "Analisis kode statis (Static Code Analysis)",
        "paraphrase": "Analisis kode statis memeriksa source code tanpa menjalankan program dan dipakai untuk memastikan kode memenuhi standar pengkodean, dengan SonarQube Quality Gate sebagai acuan kualitas [5].",
        "ieee": "A. F. Rahmawati dan Y. A. Susetyo, \u201cAnalisis quality code menggunakan SonarQube dalam suatu aplikasi berbasis Laravel,\u201d IT-Explore: Jurnal Penerapan Teknologi Informasi dan Komunikasi, vol. 2, no. 2, pp. 89\u2013103, 2023, doi: 10.24246/itexplore.v2i2.2023.pp99-103.",
        "ris": "TY  - JOUR\nTI  - Analisis Quality Code menggunakan SonarQube dalam Suatu Aplikasi Berbasis Laravel\nAU  - Rahmawati, Ajeng Febriana\nAU  - Susetyo, Yeremia Alfa\nPY  - 2023\nJO  - IT-Explore: Jurnal Penerapan Teknologi Informasi dan Komunikasi\nVL  - 2\nIS  - 2\nSP  - 89\nEP  - 103\nDO  - 10.24246/itexplore.v2i2.2023.pp99-103\nER  - ",
    },
    {
        "no": 6,
        "authors": "A. A. Aziz, N. R. M. Suradi, R. Handan, dan M. N. R. Arbain",
        "short": "Aziz dkk.",
        "year": "2025",
        "title": "Comprehensive Secure Code Review Analysis of Web Application Security Vulnerabilities",
        "venue": "Indonesian Journal of Electrical Engineering and Computer Science, vol. 39, no. 3",
        "doi": "10.11591/ijeecs.v39.i3.pp1807-1814",
        "pages": "hlm. 1807 (PDF hlm. 1)",
        "shot": "07_aziz2025.png",
        "quote": "One crucial approach to safeguarding web applications is secure code review",
        "paraphrase": "Secure code review merupakan pendekatan penting untuk melindungi aplikasi web, yaitu proses menelaah kode aplikasi secara sistematis untuk mengidentifikasi dan memitigasi kerentanan serta memastikan kepatuhan terhadap standar keamanan [6].",
        "ieee": "A. A. Aziz, N. R. M. Suradi, R. Handan, dan M. N. R. Arbain, \u201cComprehensive secure code review analysis of web application security vulnerabilities,\u201d Indonesian Journal of Electrical Engineering and Computer Science, vol. 39, no. 3, pp. 1807\u20131814, Sep. 2025, doi: 10.11591/ijeecs.v39.i3.pp1807-1814.",
        "ris": "TY  - JOUR\nTI  - Comprehensive Secure Code Review Analysis of Web Application Security Vulnerabilities\nAU  - Aziz, Azlinda Abdul\nAU  - Suradi, Nur Razia Mohd\nAU  - Handan, Rahayu\nAU  - Arbain, Mohd Noor Rizal\nPY  - 2025\nJO  - Indonesian Journal of Electrical Engineering and Computer Science\nVL  - 39\nIS  - 3\nSP  - 1807\nEP  - 1814\nDO  - 10.11591/ijeecs.v39.i3.pp1807-1814\nER  - ",
    },
    {
        "no": 7,
        "authors": "I. M. Raazi, I. Dwitawati, dan P. Nabila",
        "short": "Raazi dkk.",
        "year": "2023",
        "title": "Uji Vulnerability Assessment dalam Mengetahui Tingkat Keamanan Web Aplikasi Sistem Informasi Laporan Diskominfo dan Sandi Aceh",
        "venue": "JINTECH: Journal of Information Technology, vol. 4, no. 1",
        "doi": "10.22373/jintech.v4i1.2409",
        "pages": "hlm. 2 (PDF hlm. 2)",
        "shot": "04_raazi2023.png",
        "quote": "Data kerentanan ini dapat jadikan sebagai bahan evaluasi untuk menutup atau memperbaiki celah keamanan yang ada.",
        "paraphrase": "Hasil vulnerability assessment dapat dijadikan bahan evaluasi untuk menutup atau memperbaiki celah keamanan yang ditemukan pada aplikasi web [7].",
        "ieee": "I. M. Raazi, I. Dwitawati, dan P. Nabila, \u201cUji vulnerability assessment dalam mengetahui tingkat keamanan web aplikasi sistem informasi laporan Diskominfo dan Sandi Aceh,\u201d JINTECH: Journal of Information Technology, vol. 4, no. 1, pp. 1\u201315, Feb. 2023, doi: 10.22373/jintech.v4i1.2409.",
        "ris": "TY  - JOUR\nTI  - Uji Vulnerability Assessment dalam Mengetahui Tingkat Keamanan Web Aplikasi Sistem Informasi Laporan Diskominfo dan Sandi Aceh\nAU  - Raazi, Irfan Murti\nAU  - Dwitawati, Ima\nAU  - Nabila, Putri\nPY  - 2023\nJO  - JINTECH: Journal of Information Technology\nVL  - 4\nIS  - 1\nSP  - 1\nEP  - 15\nDO  - 10.22373/jintech.v4i1.2409\nER  - ",
    },
    {
        "no": 8,
        "authors": "F. C. Arumdiya dan C. Rudianto",
        "short": "Arumdiya & Rudianto",
        "year": "2025",
        "title": "Implementasi ISO 27001:2022 dalam Manajemen Risiko Keamanan Informasi",
        "venue": "Jurnal PETISI, vol. 6, no. 2",
        "doi": "10.36232/jurnalpetisi.v6i2.2012",
        "pages": "hlm. 143 (PDF hlm. 1)",
        "shot": "09_arumdiya2025.png",
        "quote": "Temuan ini menegaskan bahwa penerapan ISO 27001:2022 secara sistematis dapat meningkatkan efektivitas kontrol keamanan informasi",
        "paraphrase": "Penerapan ISO 27001:2022 secara sistematis terbukti meningkatkan efektivitas kontrol keamanan informasi, transparansi pengelolaan risiko, dan ketahanan organisasi terhadap ancaman siber [8].",
        "ieee": "F. C. Arumdiya dan C. Rudianto, \u201cImplementasi ISO 27001:2022 dalam manajemen risiko keamanan informasi,\u201d Jurnal PETISI, vol. 6, no. 2, pp. 143\u2013155, Jul. 2025, doi: 10.36232/jurnalpetisi.v6i2.2012.",
        "ris": "TY  - JOUR\nTI  - Implementasi ISO 27001:2022 dalam Manajemen Risiko Keamanan Informasi\nAU  - Arumdiya, Filany Cahya\nAU  - Rudianto, Christ\nPY  - 2025\nJO  - Jurnal PETISI\nVL  - 6\nIS  - 2\nSP  - 143\nEP  - 155\nDO  - 10.36232/jurnalpetisi.v6i2.2012\nER  - ",
    },
    {
        "no": 9,
        "authors": "Nurbojatmiko, M. S. K. Karimiyah, N. M. Asnadi, dan R. Anisyah",
        "short": "Nurbojatmiko dkk.",
        "year": "2025",
        "title": "ISO 27001 as Information Security Solution in Society 5.0 Era: Systematic Literature Review",
        "venue": "SinkrOn: Jurnal dan Penelitian Teknik Informatika, vol. 9, no. 1",
        "doi": "10.33395/sinkron.v9i1.14448",
        "pages": "hlm. 484 (PDF hlm. 1)",
        "shot": "10_nurbojatmiko2025.png",
        "quote": "ISO 27001 serves as a globally recognized standard framework for managing information security",
        "paraphrase": "ISO 27001 berfungsi sebagai kerangka standar yang diakui secara global untuk mengelola keamanan informasi dan menyediakan pendekatan sistematis dalam mengidentifikasi, mengevaluasi, serta mengendalikan ancaman [9].",
        "ieee": "Nurbojatmiko, M. S. K. Karimiyah, N. M. Asnadi, dan R. Anisyah, \u201cISO 27001 as information security solution in Society 5.0 era: Systematic literature review,\u201d SinkrOn: Jurnal dan Penelitian Teknik Informatika, vol. 9, no. 1, pp. 484\u2013492, Jan. 2025, doi: 10.33395/sinkron.v9i1.14448.",
        "ris": "TY  - JOUR\nTI  - ISO 27001 as Information Security Solution in Society 5.0 Era: Systematic Literature Review\nAU  - Nurbojatmiko\nAU  - Karimiyah, Muhammad Sharhan Khatami\nAU  - Asnadi, Nur Muhammad\nAU  - Anisyah, Rifka\nPY  - 2025\nJO  - SinkrOn: Jurnal dan Penelitian Teknik Informatika\nVL  - 9\nIS  - 1\nSP  - 484\nEP  - 492\nDO  - 10.33395/sinkron.v9i1.14448\nER  - ",
    },
    {
        "no": 10,
        "authors": "M. A. Mu\u2019min, N. Tristanti, dan G. P. I. Fanani",
        "short": "Mu\u2019min dkk.",
        "year": "2025",
        "title": "Analisis dan Pengujian Kerentanan Website menggunakan OWASP ZAP",
        "venue": "Jurnal Riset Sistem dan Teknologi Informasi (RESTIA), vol. 3, no. 1",
        "doi": "10.30787/restia.v3i1.1886",
        "pages": "hlm. 36 (PDF hlm. 1)",
        "shot": "05_mumin2025.png",
        "quote": "Analisis kerentanan berbasis OWASP ZAP membantu mengidentifikasi tingkat keamanan aplikasi web",
        "paraphrase": "Analisis kerentanan berbasis OWASP ZAP menggunakan pemindaian pasif dan aktif untuk mendeteksi celah seperti injeksi SQL, cross-site scripting, dan konfigurasi yang tidak aman [10].",
        "ieee": "M. A. Mu\u2019min, N. Tristanti, dan G. P. I. Fanani, \u201cAnalisis dan pengujian kerentanan website menggunakan OWASP ZAP,\u201d Jurnal Riset Sistem dan Teknologi Informasi (RESTIA), vol. 3, no. 1, pp. 36\u201350, 2025, doi: 10.30787/restia.v3i1.1886.",
        "ris": "TY  - JOUR\nTI  - Analisis dan Pengujian Kerentanan Website menggunakan OWASP ZAP\nAU  - Mu'min, Muhammad Amirul\nAU  - Tristanti, Novi\nAU  - Fanani, Galih Pramuja Inngam\nPY  - 2025\nJO  - Jurnal Riset Sistem dan Teknologi Informasi (RESTIA)\nVL  - 3\nIS  - 1\nSP  - 36\nEP  - 50\nDO  - 10.30787/restia.v3i1.1886\nER  - ",
    },
]


# IEEE: nomor sitasi mengikuti urutan kemunculan pertama pada teks
ORDER = [2, 1, 3, 7, 10, 5, 6, 4, 8, 9]
MAP = {old: new for new, old in enumerate(ORDER, start=1)}
REFS = sorted(REFS, key=lambda r: MAP[r["no"]])
for _ref in REFS:
    _ref["no"] = MAP[_ref["no"]]


def fix(text):
    return re.sub(r"\[(\d+)\]", lambda m: f"[{MAP[int(m.group(1))]}]", text)


def set_run_font(run, size=None, bold=None, italic=None, color=None):
    run.font.name = FONT
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    rfonts.set(qn("w:ascii"), FONT)
    rfonts.set(qn("w:hAnsi"), FONT)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    if color is not None:
        run.font.color.rgb = RGBColor(*color)


def setup_document():
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Cm(21)
    sec.page_height = Cm(29.7)
    sec.left_margin = Cm(4)
    sec.right_margin = Cm(3)
    sec.top_margin = Cm(3)
    sec.bottom_margin = Cm(4)

    st = doc.styles["Normal"]
    st.font.name = FONT
    st.font.size = Pt(11)
    st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    st.paragraph_format.line_spacing = 1.15
    st.paragraph_format.space_after = Pt(10)
    st.paragraph_format.space_before = Pt(0)

    h1 = doc.styles["Heading 1"]
    h1.font.name = FONT
    h1.font.size = Pt(20)
    h1.font.bold = True
    h1.font.color.rgb = RGBColor(0, 0, 0)
    h1.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    h1.paragraph_format.space_before = Pt(0)
    h1.paragraph_format.space_after = Pt(10)
    h1.paragraph_format.line_spacing = 1.15
    h1.paragraph_format.keep_with_next = True

    h2 = doc.styles["Heading 2"]
    h2.font.name = FONT
    h2.font.size = Pt(11)
    h2.font.bold = True
    h2.font.color.rgb = RGBColor(0, 0, 0)
    h2.paragraph_format.space_before = Pt(12)
    h2.paragraph_format.space_after = Pt(6)
    h2.paragraph_format.line_spacing = 1.15
    h2.paragraph_format.keep_with_next = True

    h3 = doc.styles["Heading 3"]
    h3.font.name = FONT
    h3.font.size = Pt(11)
    h3.font.bold = True
    h3.font.color.rgb = RGBColor(0, 0, 0)
    h3.paragraph_format.space_before = Pt(10)
    h3.paragraph_format.space_after = Pt(4)
    h3.paragraph_format.keep_with_next = True

    cap = doc.styles["Caption"]
    cap.font.name = FONT
    cap.font.size = Pt(9)
    cap.font.italic = True
    cap.font.color.rgb = RGBColor(14, 40, 65)
    cap.paragraph_format.space_after = Pt(6)

    zoom = doc.settings.element.find(qn("w:zoom"))
    if zoom is not None:
        zoom.set(qn("w:percent"), "100")
    return doc


def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run()
    fld1 = OxmlElement("w:fldChar")
    fld1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = "PAGE"
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "separate")
    fld3 = OxmlElement("w:fldChar")
    fld3.set(qn("w:fldCharType"), "end")
    run._r.append(fld1)
    run._r.append(instr)
    run._r.append(fld2)
    run._r.append(fld3)
    set_run_font(run, size=10)


def body(doc, text, first=False, space_after=10, justify=True):
    p = doc.add_paragraph()
    if justify:
        p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    r = p.add_run(fix(text))
    set_run_font(r, size=11)
    return p


def numbered(doc, num, text):
    p = doc.add_paragraph()
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.left_indent = Cm(0.75)
    p.paragraph_format.first_line_indent = Cm(-0.75)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.line_spacing = 1.15
    r = p.add_run(f"{num}. ")
    set_run_font(r, size=11)
    r2 = p.add_run(fix(text))
    set_run_font(r2, size=11)
    return p


def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hexcolor)
    tcPr.append(shd)


def cell_text(cell, text, bold=False, size=9.5, align=WD_ALIGN_PARAGRAPH.LEFT):
    cell.text = ""
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.line_spacing = 1.0
    r = p.add_run(text)
    set_run_font(r, size=size, bold=bold)


def add_table(doc, headers, rows, widths, header_fill="E8EDF3", font_size=9.5):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    for i, w in enumerate(widths):
        t.columns[i].width = Cm(w)
    tblPr = t._tbl.tblPr
    old_w = tblPr.find(qn("w:tblW"))
    if old_w is not None:
        tblPr.remove(old_w)
    tblW = OxmlElement("w:tblW")
    tblW.set(qn("w:type"), "dxa")
    tblW.set(qn("w:w"), str(int(sum(widths) * 567)))
    tblPr.insert_element_before(
        tblW,
        "w:jc", "w:tblCellSpacing", "w:tblInd", "w:tblBorders",
        "w:shd", "w:tblLayout", "w:tblCellMar", "w:tblLook",
    )
    for i, h in enumerate(headers):
        c = t.rows[0].cells[i]
        c.width = Cm(widths[i])
        cell_text(c, h, bold=True, size=font_size, align=WD_ALIGN_PARAGRAPH.CENTER)
        shade(c, header_fill)
    for row in rows:
        cells = t.add_row().cells
        for i, val in enumerate(row):
            cells[i].width = Cm(widths[i])
            cell_text(cells[i], val, size=font_size)
    trPr = t.rows[0]._tr.get_or_add_trPr()
    tblHeader = OxmlElement("w:tblHeader")
    tblHeader.set(qn("w:val"), "true")
    trPr.append(tblHeader)
    return t


def build_bukti():
    doc = setup_document()
    add_page_number(doc.sections[0].footer.paragraphs[0])

    doc.add_heading("LAMPIRAN BUKTI SITASI BAB I", level=1)
    body(doc, "Lampiran ini memuat bukti untuk setiap sitasi yang digunakan pada Bab I. Seluruh sumber merupakan artikel jurnal nasional Indonesia terbitan 2023\u20132025 dan relevan dengan produk yang dikembangkan, yaitu FUSE sebagai aplikasi generator website berbasis AI dengan penerapan Secure SDLC, NIST SSDF, dan ISO/IEC 27001:2022. Setiap bukti terdiri atas tangkapan layar bagian yang disitasi, kutipan asli, parafrase yang digunakan di Bab I, dan bentuk sitasi IEEE.")
    body(doc, "Tangkapan layar diambil langsung dari PDF resmi jurnal. Bagian yang disitasi ditandai dengan sorotan kuning. Nomor halaman mengikuti halaman cetak jurnal; nomor halaman PDF dicantumkan bila berbeda.")

    p = doc.add_paragraph(style="Caption")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("Tabel L. 1 Rekapitulasi Sitasi dan Rentang Tahun")
    set_run_font(r, size=9, italic=True, color=(14, 40, 65))
    rows = []
    for ref in REFS:
        rows.append([f"[{ref['no']}]", ref["short"], ref["year"], ref["venue"].split(",")[0], "Ya (2021\u20132026)"])
    add_table(doc, ["No", "Penulis", "Tahun", "Jurnal", "Sesuai rentang"], rows, [1.2, 3.4, 1.3, 6.4, 1.7], font_size=8.5)
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    r = p.add_run("Sumber: pengolahan penulis (2026)")
    set_run_font(r, size=9, italic=True)

    for i, ref in enumerate(REFS):
        h = doc.add_heading(f"[{ref['no']}] {ref['short']} ({ref['year']})", level=2)
        if i > 0:
            h.paragraph_format.page_break_before = True
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(4)
        title = ref["title"].rstrip(".")
        sep = "" if title.endswith("?") else "."
        r = p.add_run(f"{title}{sep} {ref['venue']}. DOI: {ref['doi']}. Halaman bukti: {ref['pages']}.")
        set_run_font(r, size=10)

        img_path = os.path.join(SHOTS, ref["shot"])
        with Image.open(img_path) as im:
            w, _ = im.size
            target = 13.5 if w > 1100 else 11.5
            doc.add_picture(img_path, width=Cm(target))
        pic_par = doc.paragraphs[-1]
        pic_par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pic_par.paragraph_format.space_before = Pt(6)
        pic_par.paragraph_format.space_after = Pt(2)

        p = doc.add_paragraph(style="Caption")
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(f"Gambar L. {ref['no']} Bukti kutipan [{ref['no']}] dari {ref['short']} ({ref['year']}), {ref['pages']}")
        set_run_font(r, size=9, italic=True, color=(14, 40, 65))

        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run("Kutipan asli:")
        set_run_font(r, size=10, bold=True)
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Cm(0.6)
        p.paragraph_format.space_after = Pt(8)
        r = p.add_run(f"\u201c{ref['quote']}\u201d")
        set_run_font(r, size=10, italic=True)

        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run("Parafrase yang digunakan dalam Bab I:")
        set_run_font(r, size=10, bold=True)
        p = doc.add_paragraph()
        p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.left_indent = Cm(0.6)
        p.paragraph_format.space_after = Pt(8)
        r = p.add_run(fix(ref["paraphrase"]))
        set_run_font(r, size=10)

        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run("Bentuk sitasi IEEE:")
        set_run_font(r, size=10, bold=True)
        p = doc.add_paragraph()
        p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.left_indent = Cm(0.6)
        p.paragraph_format.space_after = Pt(4)
        r = p.add_run(ref["ieee"])
        set_run_font(r, size=9.5)

    doc.add_page_break()
    doc.add_heading("CATATAN PENGELOLAAN SITASI", level=1)
    body(doc, "Seluruh entri di atas disiapkan dalam format RIS dan telah dimasukkan ke pustaka Zotero pada koleksi \u201cFUSE - Bab I\u201d. Berkas impor tersedia pada LaporanTA/bukti-sitasi/referensi-fuse.ris bila pustaka perlu dibangun ulang.")
    body(doc, "Daftar pustaka pada Bab I menggunakan gaya IEEE. Nomor sitasi mengikuti urutan kemunculan pada teks.")

    doc.save(OUT_BUKTI)
    print("saved", OUT_BUKTI)


def build_ris():
    path = os.path.join(HERE, "referensi-fuse.ris")
    with open(path, "w", encoding="utf-8") as f:
        for ref in REFS:
            f.write(ref["ris"].strip() + "\n\n")
    print("saved", path)


if __name__ == "__main__":
    build_bukti()
    build_ris()
