"""Create the A2 project poster for Human-Aware Task Allocation."""

from pathlib import Path
from textwrap import wrap

from reportlab.lib import colors
from reportlab.lib.pagesizes import A2
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas


OUT = Path(__file__).resolve().parents[1] / "output" / "pdf" / "Human_Aware_Task_Allocation_Poster.pdf"
W, H = A2
MAROON = colors.HexColor("#8f0926")
INK = colors.HexColor("#303036")
MUTED = colors.HexColor("#55555a")
PALE_BLUE = colors.HexColor("#e4edf7")
PALE_GREEN = colors.HexColor("#e5f3e7")
PALE_PEACH = colors.HexColor("#fbeade")
PALE_LILAC = colors.HexColor("#eee9f7")
PALE_PINK = colors.HexColor("#f8e4e8")


def fit_text(c, text, x, y, max_width, size, font="Helvetica", color=INK):
    """Draw a single line, shrinking only when necessary."""
    current = size
    while current > 7 and stringWidth(text, font, current) > max_width:
        current -= 0.5
    c.setFont(font, current)
    c.setFillColor(color)
    c.drawString(x, y, text)


def wrapped(c, text, x, y, width, size=14, leading=18, font="Helvetica", color=INK, max_lines=None):
    chars = max(18, int(width / (size * 0.52)))
    lines = []
    for paragraph in text.split("\n"):
        lines.extend(wrap(paragraph, chars) or [""])
    if max_lines:
        lines = lines[:max_lines]
    c.setFont(font, size)
    c.setFillColor(color)
    for line in lines:
        c.drawString(x, y, line)
        y -= leading
    return y


def section(c, x, y, w, h, title, fill=colors.white):
    c.setStrokeColor(MAROON)
    c.setLineWidth(1.2)
    c.setFillColor(fill)
    c.rect(x, y, w, h, stroke=1, fill=1)
    c.setFillColor(MAROON)
    c.rect(x, y + h - 34, w, 34, stroke=0, fill=1)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 18)
    c.drawCentredString(x + w / 2, y + h - 24, title)


def bullet_list(c, items, x, y, width, size=13, leading=17, bullet="■"):
    for item in items:
        c.setFillColor(MAROON)
        c.setFont("Helvetica-Bold", size)
        c.drawString(x, y, bullet)
        y = wrapped(c, item, x + 16, y, width - 16, size, leading, color=INK)
        y -= 3
    return y


def flow_box(c, x, y, w, h, title, subtitle, fill):
    c.setFillColor(fill)
    c.setStrokeColor(MAROON)
    c.setLineWidth(1)
    c.roundRect(x, y, w, h, 9, stroke=1, fill=1)
    c.setFillColor(MAROON)
    c.setFont("Helvetica-Bold", 13)
    c.drawCentredString(x + w / 2, y + h - 22, title)
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 11)
    c.drawCentredString(x + w / 2, y + 17, subtitle)


def arrow(c, x1, y1, x2, y2):
    c.setStrokeColor(colors.HexColor("#444448"))
    c.setFillColor(colors.HexColor("#444448"))
    c.setLineWidth(1.4)
    c.line(x1, y1, x2, y2)
    c.line(x2, y2, x2 - 7, y2 + 4)
    c.line(x2, y2, x2 - 7, y2 - 4)


def make_poster():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(OUT), pagesize=A2)
    c.setTitle("Human-Aware Task Allocation - Project Poster")
    margin = 30
    content_w = W - 2 * margin

    c.setFillColor(colors.white)
    c.rect(0, 0, W, H, stroke=0, fill=1)

    # Header mirrors the supplied institute poster hierarchy.
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 16)
    c.drawCentredString(W / 2, H - 34, "SRI KRISHNADEVARAYA EDUCATIONAL TRUST")
    c.setFillColor(MAROON)
    c.setFont("Times-Bold", 29)
    c.drawCentredString(W / 2, H - 68, "SIR M. VISVESVARAYA INSTITUTE OF TECHNOLOGY")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 13)
    c.drawCentredString(W / 2, H - 91, "(Affiliated to VTU-Belagavi, Recognized by AICTE and Accredited by NAAC)")
    c.setFillColor(MAROON)
    c.rect(230, H - 132, W - 460, 29, stroke=0, fill=1)
    c.setFillColor(colors.white)
    c.setFont("Times-Bold", 17)
    c.drawCentredString(W / 2, H - 123, "Department of Information Science and Engineering")
    c.setFillColor(MAROON)
    c.setFont("Times-Bold", 28)
    c.drawCentredString(W / 2, H - 166, "INNOVISTA 3.0 - 2026")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 15)
    c.drawCentredString(W / 2, H - 190, "7th Semester Engineering Project Exhibition")
    c.setFillColor(MAROON)
    c.roundRect(30, H - 245, W - 60, 42, 7, stroke=0, fill=1)
    c.setFillColor(colors.white)
    c.setFont("Times-Bold", 22)
    c.drawCentredString(W / 2, H - 220, "Human-Aware Task Allocation System")
    c.setFont("Helvetica-Bold", 13)
    c.drawCentredString(W / 2, H - 238, "for Human-Centered Workforce Operations")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 13)
    c.drawString(margin, H - 273, "PROJECT EXHIBITION POSTER")
    c.drawRightString(W - margin, H - 273, "Python + FastAPI + Next.js + PostgreSQL-ready")

    # Two-column problem/objectives
    top = H - 295
    col_gap = 24
    col_w = (content_w - col_gap) / 2
    box_h = 162
    section(c, margin, top - box_h, col_w, box_h, "Problem Statement")
    wrapped(c, "Work allocation is often based on availability alone. That misses skills, experience, workload, historical performance and sudden disturbances. The result is avoidable overload, slow reassignment and decisions that are difficult to explain. This project brings those signals into one human-aware decision workspace.", margin + 16, top - 62, col_w - 32, 13, 17, max_lines=7)
    section(c, margin + col_w + col_gap, top - box_h, col_w, box_h, "Objectives")
    bullet_list(c, [
        "Recommend people using skills, capacity, availability and experience.",
        "Show why an allocation was ranked, not only the final choice.",
        "Detect disturbances and support safe, explainable reallocation.",
        "Predict completion time from the available task and workforce signals.",
        "Provide reports, audit history and role-aware operational views.",
    ], margin + col_w + col_gap + 16, top - 62, col_w - 32, 12, 15)

    # Architecture and technology
    top -= box_h + 18
    arch_w = content_w * 0.68
    tech_w = content_w - arch_w - col_gap
    arch_h = 225
    section(c, margin, top - arch_h, arch_w, arch_h, "System Architecture")
    bx = margin + 18
    by = top - 95
    bw = (arch_w - 72) / 4
    bh = 55
    flow_box(c, bx, by, bw, bh, "Workforce data", "skills / load / time", PALE_BLUE)
    flow_box(c, bx + bw + 12, by, bw, bh, "FastAPI", "typed REST + auth", PALE_LILAC)
    flow_box(c, bx + 2 * (bw + 12), by, bw, bh, "Allocator", "rank + explain", PALE_GREEN)
    flow_box(c, bx + 3 * (bw + 12), by, bw, bh, "Workspace", "Next.js dashboard", PALE_PEACH)
    for i in range(3):
        arrow(c, bx + bw + i * (bw + 12), by + bh / 2, bx + bw + 10 + i * (bw + 12), by + bh / 2)
    by2 = top - 165
    flow_box(c, bx, by2, bw, bh, "Disturbance", "delay / absence", PALE_PINK)
    flow_box(c, bx + bw + 12, by2, bw, bh, "Reallocation", "safe alternatives", PALE_BLUE)
    flow_box(c, bx + 2 * (bw + 12), by2, bw, bh, "Reports + audit", "weekly / monthly / Q", PALE_GREEN)
    flow_box(c, bx + 3 * (bw + 12), by2, bw, bh, "Notifications", "manager + employee", PALE_PEACH)
    for i in range(3):
        arrow(c, bx + bw + i * (bw + 12), by2 + bh / 2, bx + bw + 10 + i * (bw + 12), by2 + bh / 2)
    section(c, margin + arch_w + col_gap, top - arch_h, tech_w, arch_h, "Technology")
    wrapped(c, "STACK\nPython, FastAPI, Pydantic\nTypeScript, Next.js, Tailwind\nSQLite locally; PostgreSQL-ready deployment\nScikit-learn completion model\nSMTP notifications and audit logging\n\nDATA\nStructured workforce, task, assignment, disturbance, report and prediction records.\nSynthetic demonstration data; no performance claims.", margin + arch_w + col_gap + 16, top - 62, tech_w - 32, 10.5, 14, max_lines=16)

    # Algorithms
    top -= arch_h + 18
    alg_h = 184
    section(c, margin, top - alg_h, content_w, alg_h, "Algorithms and Operational Flow")
    card_gap = 10
    card_w = (content_w - 2 * 18 - 5 * card_gap) / 6
    cards = [
        ("1. Normalize", "Validate skills, status, capacity and task fields.", PALE_BLUE),
        ("2. Score", "Combine fit, availability, workload and experience.", PALE_GREEN),
        ("3. Explain", "Expose ranked factors behind each recommendation.", PALE_PEACH),
        ("4. Predict", "Estimate completion time using the trained model.", PALE_LILAC),
        ("5. Adapt", "Re-rank alternatives when a disturbance appears.", PALE_PINK),
        ("6. Report", "Turn events into auditable period summaries.", PALE_BLUE),
    ]
    y = top - 148
    for i, (title, body, fill) in enumerate(cards):
        x = margin + 18 + i * (card_w + card_gap)
        c.setFillColor(fill); c.setStrokeColor(MAROON); c.rect(x, y, card_w, 92, stroke=1, fill=1)
        c.setFillColor(MAROON); c.setFont("Helvetica-Bold", 12); c.drawCentredString(x + card_w / 2, y + 74, title)
        wrapped(c, body, x + 9, y + 53, card_w - 18, 10.5, 13, max_lines=3)

    # Results and design status
    top -= alg_h + 18
    result_h = 214
    section(c, margin, top - result_h, content_w, result_h, "Results: Design Status and Evaluation Plan")
    third = (content_w - 36) / 3
    cols = [margin + 14, margin + 14 + third + 4, margin + 14 + 2 * (third + 4)]
    for x, title in zip(cols, ["Implemented baseline", "What is measured next", "Responsible claims"]):
        c.setFillColor(PALE_PINK); c.setStrokeColor(MAROON); c.rect(x, top - 82, third, 35, stroke=1, fill=1)
        c.setFillColor(MAROON); c.setFont("Helvetica-Bold", 13); c.drawCentredString(x + third / 2, top - 70, title)
    bullet_list(c, ["Role-aware login and API", "Employee and task management", "Allocation + reallocation flows", "Disturbance reporting", "Analytics and period reports"], cols[0] + 12, top - 105, third - 24, 11.5, 15)
    bullet_list(c, ["Compare predicted vs actual hours", "Measure allocation fairness", "Test overload and recovery scenarios", "Validate audit completeness", "Run API and frontend contract checks"], cols[1] + 12, top - 105, third - 24, 11.5, 15)
    bullet_list(c, ["Synthetic data supports demonstration only", "No clinical or productivity benefit is claimed", "Human managers remain in the decision loop", "Every change should remain explainable"], cols[2] + 12, top - 105, third - 24, 11.5, 15)

    # Bottom sections
    top -= result_h + 18
    bottom_h = 430
    left_w = content_w * .49
    mid_w = content_w * .25
    right_w = content_w - left_w - mid_w - 2 * col_gap
    section(c, margin, top - bottom_h, left_w, bottom_h, "Key Design Principles")
    bullet_list(c, [
        "Human context matters: skills, capacity and availability are first-class signals.",
        "Recommendations are explainable and reviewable before assignment.",
        "Disturbances trigger adaptation instead of silent failure.",
        "Reports preserve operational history for learning and accountability.",
        "SQLite keeps local development simple; PostgreSQL is the durable deployment target.",
    ], margin + 18, top - 66, left_w - 36, 13, 19)
    section(c, margin + left_w + col_gap, top - bottom_h, mid_w, bottom_h, "Project Status")
    wrapped(c, "WORKING\n\nDashboard and API\nAuthentication and roles\nAllocation and reallocation\nReports and analytics\nEmail notification path\n\nNEXT\n\nPostgreSQL cutover\nReal historical evaluation\nProduction hardening", margin + left_w + col_gap + 16, top - 66, mid_w - 32, 13, 19, font="Helvetica-Bold", color=INK)
    section(c, margin + left_w + mid_w + 2 * col_gap, top - bottom_h, right_w, bottom_h, "Conclusion and Future Scope")
    wrapped(c, "Human-Aware Task Allocation turns a static task list into an adaptive operating system for teams. The current product connects allocation, prediction, disturbance response, reporting and auditability in one workflow.\n\nFuture work: migrate the deployed source of truth to PostgreSQL, collect real completed-task history, benchmark fairness and completion quality, add stronger identity management, and introduce real-time updates only where they improve decisions.", margin + left_w + mid_w + 2 * col_gap + 16, top - 68, right_w - 32, 12, 17, max_lines=19)

    # Team and guide blocks match the reference poster footer.
    footer_y = 42
    footer_h = 94
    team_w = content_w * .49
    guide_x = margin + team_w + col_gap
    guide_w = content_w - team_w - col_gap
    section(c, margin, footer_y, team_w, footer_h, "Team Members")
    c.setFillColor(INK)
    c.setFont("Helvetica", 12)
    members = [
        ("1. Adarsh K G", "1MV24IS007"),
        ("2. AKSHAY S BHAT", "1MV24IS011"),
        ("3. CHANDAN M", "1MV24IS033"),
        ("4. DAKSH A B", "1MV24IS038"),
    ]
    for i, (name, usn) in enumerate(members):
        yy = footer_y + footer_h - 45 - i * 15
        c.drawString(margin + 18, yy, name)
        c.drawString(margin + team_w - 105, yy, usn)
    section(c, guide_x, footer_y, guide_w, footer_h, "Project Guide")
    c.setFillColor(MAROON)
    c.setFont("Times-Bold", 18)
    c.drawCentredString(guide_x + guide_w / 2, footer_y + 38, "Mr. Muthuramalingam B")
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 13)
    c.drawCentredString(guide_x + guide_w / 2, footer_y + 18, "Assistant Professor, Dept. of ISE")
    c.save()


if __name__ == "__main__":
    make_poster()
    print(OUT)
