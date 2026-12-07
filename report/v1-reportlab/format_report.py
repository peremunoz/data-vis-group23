"""Rebuild the final LaLiga report from the original draft PDF.

Install dependencies with ``python3 -m pip install reportlab pypdf``.
Run ``python3 format_report.py "Visualizing Squad Value_draft.pdf"``.
The script extracts the draft's text and three screenshots, then applies the
final copyedits, typesetting, and references. It uses macOS's Georgia and Arial
fonts by default. Pass --fonts-dir to use the same TrueType fonts elsewhere.
"""

import argparse
import re
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, Table, TableStyle

parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
parser.add_argument('draft_pdf', type=Path, help='Original seven-page draft PDF')
parser.add_argument('-o', '--output', type=Path, default=Path('Visualizing_Squad_Value_LaLiga.pdf'),
                    help='Path for the generated report')
parser.add_argument('--fonts-dir', type=Path, default=Path('/System/Library/Fonts/Supplemental'),
                    help='Directory containing the Georgia and Arial TrueType fonts')
args = parser.parse_args()
if args.draft_pdf.resolve() == args.output.resolve():
    parser.error('Choose an output path different from the source PDF.')

draft = PdfReader(args.draft_pdf)
if len(draft.pages) != 7:
    parser.error('This script expects the original seven-page LaLiga draft.')
args.output.parent.mkdir(parents=True, exist_ok=True)

TITLE = 'Visualizing Squad Value, Results and Team Profiles in LaLiga'
AUTHORS = ('Pau Viñas Francisco', 'Álvaro González Gamella', 'Pere Muñoz Figuerol', 'Faysal Badaoui Mahdad')
FONTS = args.fonts_dir
for family in ('Georgia', 'Arial'):
    for suffix in ('', ' Bold', ' Italic', ' Bold Italic'):
        name = family + suffix.replace(' ', '-')
        pdfmetrics.registerFont(TTFont(name, FONTS / (family + suffix + '.ttf')))
    pdfmetrics.registerFontFamily(family, normal=family, bold=f'{family}-Bold', italic=f'{family}-Italic', boldItalic=f'{family}-Bold-Italic')

W, H = A4
M = 46
CW = W - 2 * M
INK = colors.HexColor('#1b2b38')
MUTED = colors.HexColor('#455664')
TEAL = colors.HexColor('#155e63')
LINE = colors.HexColor('#cfdbdd')
WASH = colors.HexColor('#eaf3f3')
STRIPE = colors.HexColor('#f5f8f9')


def style(name, font, size, leading, color=INK):
    return ParagraphStyle(name, fontName=font, fontSize=size, leading=leading, textColor=color)


STYLES = {
    'title': style('title', 'Georgia-Bold', 26, 31),
    'deck': style('deck', 'Georgia', 11.6, 16, MUTED),
    'authors': style('authors', 'Arial-Bold', 10.3, 14.2),
    'h1': style('h1', 'Georgia-Bold', 16.8, 21),
    'h2': style('h2', 'Arial-Bold', 12.2, 16, TEAL),
    'h3': style('h3', 'Arial-Bold', 10.3, 13.5, TEAL),
    'body': style('body', 'Georgia', 10.35, 14.45),
    'cap': style('cap', 'Arial', 8.8, 11.6, MUTED),
    'th': style('th', 'Arial-Bold', 8.85, 11.6, TEAL),
    'td': style('td', 'Arial', 9.1, 12.2),
    'bib': style('bib', 'Arial', 9.45, 13.25),
}

pdf = canvas.Canvas(str(args.output), pagesize=A4, pageCompression=1)
pdf.setTitle(TITLE)
pdf.setAuthor('; '.join(AUTHORS))
pdf.setSubject('Data Visualization course project • Aarhus University • Group 23')
pdf.setCreator('Data Visualization • Group 23')
pdf.setViewerPreference('DisplayDocTitle', 'true')
page_num = 0
y = 0


def rule(yy):
    pdf.setStrokeColor(LINE)
    pdf.setLineWidth(0.65)
    pdf.line(M, yy, W - M, yy)


def start(label):
    global page_num, y
    page_num += 1
    pdf.setFont('Arial-Bold', 8.4)
    pdf.setFillColor(TEAL)
    pdf.drawString(M, H - 34, 'AARHUS UNIVERSITY  /  DATA VISUALIZATION')
    pdf.setFillColor(MUTED)
    pdf.drawRightString(W - M, H - 34, label)
    rule(H - 43)
    y = H - 61


def end():
    if y < 53:
        raise ValueError(f'Page {page_num} exceeds its content area at y = {y:.1f}')
    print(f'Page {page_num} has {y - 53:.1f} pts unused body space')
    rule(41)
    pdf.setFillColor(MUTED)
    pdf.setFont('Arial', 8.2)
    pdf.drawString(M, 27, 'Group 23  •  Fall 2026')
    pdf.drawRightString(W - M, 27, str(page_num))
    pdf.showPage()


def link(url, label):
    return f'<link href="{escape(url, {chr(34): "&quot;"})}" color="#155e63">{escape(label)}</link>'


def hyphens(text):
    return text.translate(str.maketrans({'–': '-', '—': '-', '‑': '-'}))


def add_inline_markup(text, bold=(), italic=()):
    text = escape(hyphens(text))
    for phrase in bold:
        label = escape(phrase)
        text = text.replace(label, f'<b>{label}</b>', 1)
    for phrase in italic:
        label = escape(phrase)
        text = text.replace(label, f'<i>{label}</i>', 1)
    def cite(match):
        numbers = match[1].split(', ')
        return '[' + ', '.join(link(f'#ref-{num}', num) for num in numbers) + ']'
    return re.sub(r'\[(\d+(?:, \d+)*)\]', cite, text)


def para(text, kind='body', gap=8, inset=0, marked=False):
    global y
    paragraph = Paragraph(text if marked else add_inline_markup(text), STYLES[kind])
    _, height = paragraph.wrap(CW - inset, H)
    paragraph.drawOn(pdf, M + inset, y - height)
    y -= height + gap


def heading(text, level=0, gap=7, before=0, kind=None, bookmark=True):
    global y
    y -= before
    if bookmark:
        key = re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')
        pdf.bookmarkHorizontalAbsolute(key, y + 3)
        pdf.addOutlineEntry(text, key, level=level)
    para(text, kind or ('h1' if level == 0 else 'h2'), gap=gap)


def bullet(text, bold=(), italic=()):
    pdf.setFillColor(TEAL)
    pdf.circle(M + 4, y - 7, 1.55, fill=1, stroke=0)
    para(add_inline_markup(text, bold=bold, italic=italic), gap=4, inset=14, marked=True)


def table(rows, widths, gap=8, emph_first=False):
    global y
    cells = []
    for i, row in enumerate(rows):
        line_cells = []
        for j, text in enumerate(row):
            value = add_inline_markup(text)
            if i > 0 and j == 0 and emph_first:
                value = f'<b>{value}</b>'
            line_cells.append(Paragraph(value, STYLES['th' if i == 0 else 'td']))
        cells.append(line_cells)
    grid = Table(cells, colWidths=widths, hAlign='LEFT')
    grid.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), WASH),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, STRIPE]),
        ('LINEABOVE', (0, 0), (-1, 0), .65, LINE),
        ('LINEBELOW', (0, 0), (-1, 0), .65, LINE),
        ('LINEBELOW', (0, -1), (-1, -1), .65, LINE),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 4.25),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4.25),
    ]))
    _, height = grid.wrap(CW, H)
    grid.drawOn(pdf, M, y - height)
    y -= height + gap


def figure(draft_page, width, caption):
    global y
    original_image = draft.pages[draft_page - 1].images[0]
    jpeg = original_image.indirect_reference.get_object().get_data()
    figure_image = ImageReader(BytesIO(jpeg))
    image_w, image_h = figure_image.getSize()
    height = width * image_h / image_w
    pdf.drawImage(figure_image, M + (CW - width) / 2, y - height, width, height)
    y -= height + 5
    title, rest = caption.split('. ', 1)
    para(f'<b>{escape(title)}.</b> {add_inline_markup(rest)}', 'cap', gap=9, marked=True)


def normalize(text):
    text = re.sub(r'-[ \t]*\n\s*(?=\w)', '-', text)
    return ' '.join(text.split())


pages = [page.extract_text() for page in draft.pages]
remove = re.compile(r'^\s*(AARHUS UNIVERSITY\s*/\s*DATA VISUALIZATION|Group 23\s*•\s*Fall 2026\s*•\s*Working draft \d+|COURSE PROJECT REPORT|VISUALIZATION PROBLEM|INTERACTIVE DESIGN|WORKED EXAMPLE|TIME, LIMITATIONS AND CONTRIBUTIONS|APPENDIX)\s*$', re.MULTILINE)
cleaned = '\n'.join(remove.sub('', page) for page in pages)
clean = normalize(cleaned)


def raw(start, end):
    left = clean.index(start)
    right = clean.index(end, left + len(start))
    return clean[left:right].strip()


def excerpt(start, end, edits=()):
    text = raw(start, end)
    for before, after in edits:
        if text.count(before) != 1:
            raise ValueError(f'Expected the phrase once: {before}')
        text = text.replace(before, after)
    return text


start('COURSE PROJECT REPORT')
para('Visualizing Squad Value, Results<br/>and Team Profiles in LaLiga', 'title', gap=7, marked=True)
para('An interactive comparison of club performance across 11 seasons', 'deck', gap=13)
para('Pau Viñas Francisco, Álvaro González Gamella,<br/>Pere Muñoz Figuerol and Faysal Badaoui Mahdad', 'authors', gap=16, marked=True)
rule(y)
heading('1 Introduction and motivation', before=11)
para(excerpt('The LaLiga table', 'The scatterplot compares each', [('Cases like this', 'Cases like these')]))
para(excerpt('The scatterplot compares each', 'The radar chart lets readers'))
para(excerpt('The radar chart lets readers', '2 Related work'))
heading('2 Related work', before=5)
para(add_inline_markup(excerpt('The CIES Football Observatory', 'Visualizing Soccer Player Stats, an'), italic=('Digital Atlas', 'SoccerStories')), marked=True)
para(add_inline_markup(excerpt('Visualizing Soccer Player Stats, an', '3 The visualization problem'), italic=('Visualizing Soccer Player Stats',)), marked=True)
end()

start('DATA AND VARIABLES')
heading('3 The visualization problem: data and task abstraction')
heading('3.1 Dataset and sources', level=1)
para(excerpt('The dataset covers', 'Scatterplot data.Squad'), gap=6)
scatter_sources = excerpt('Scatterplot data.Squad', 'Radar data.', [
    ('data.Squad valuations come from Transfermarkt.', 'data. Squad valuations come from Transfermarkt [7].'),
    ('through 2024/25, with the 2025/26 points taken from Transfermarkt [7, 8].', 'through 2024/25 [8], with the 2025/26 points taken from Transfermarkt [7].'),
])
para(add_inline_markup(scatter_sources, bold=('Scatterplot data.',)), gap=6, marked=True)
para(add_inline_markup(excerpt('Radar data.', '• Squad continuity'), bold=('Radar data.',)), gap=5, marked=True)
for i, (start_phrase, end_phrase, bold, italics) in enumerate([
    ('Squad continuity uses player', '• Value concentration uses', ('Squad continuity',), ('football-datasets',)),
    ('Value concentration uses historical', '• Squad availability uses', ('Value concentration',), ()),
    ('Squad availability uses player', '• Goals minus xG and xGA', ('Squad availability',), ('availability-data',)),
    ('Goals minus xG and xGA minus goals conceded use', '3.2 Explanation of variables', ('Goals minus xG', 'xGA minus goals conceded'), ('laliga-intelligence',)),
]):
    bullet(excerpt(start_phrase, end_phrase), bold, italics)
heading('3.2 Explanation of variables', level=1, before=4)
para('<b>Scatterplot variables.</b> ' + add_inline_markup(excerpt('The horizontal axis shows each', 'Why use a share?'), bold=('share of total LaLiga squad value', 'league points')), gap=6, marked=True)
normalization = excerpt('Why use a share?', 'Radar variables')
para(add_inline_markup(normalization, bold=('Why use a share?',)), gap=6, marked=True)
para('<b>Radar variables.</b> ' + add_inline_markup(excerpt('The radar chart compares selected', 'Variable What it measures')), gap=6, marked=True)
table([
    ['Variable', 'What it measures'],
    ['Squad continuity', 'The percentage of league minutes played by players who also played for the club in the previous season.'],
    ['Value concentration', 'The percentage of the squad’s total recorded player value accounted for by its three most valuable players.'],
    ['Squad availability', '100% minus the percentage of eligible player-matchdays missed through injury. Higher values indicate greater availability.'],
    ['Goals minus xG', 'Goals scored minus expected goals per league match. A positive value means the team scored more than its chances would suggest.'],
    ['xGA minus goals conceded', 'Expected goals against minus actual goals conceded per league match. A positive value means the team conceded fewer goals than the chances it allowed would suggest.'],
], [131, CW - 131], gap=4, emph_first=True)
end()

start('TASK ABSTRACTION AND DESIGN')
heading('3.3 Task abstraction', level=1)
para(add_inline_markup(excerpt('We draw on Andrienko', 'Reader’s question (why)'), italic=('relation-seeking', 'lookup', 'elementary comparison', 'synoptic lookup')), gap=7, marked=True)
table([
    ['Reader’s question (why)', 'Abstract task (what)', 'Interaction (how)'],
    ['Which clubs earned unusually many or few points for their squad-value share?', 'Relation-seeking. Find club-seasons that deviate from the valuation-points benchmark.', 'Pick a season in Chart 1 and scan for crests well above or below the fitted line.'],
    ['Which club is that, and what were its value share and points?', 'Lookup. Retrieve identity and values for a club-season.', 'Hover over the crest in Chart 1 to read its exact values.'],
    ['What differed between clubs with similar value shares and different points totals?', 'Comparison. Compare factors for two or three selected club-seasons.', 'Select the clubs in Chart 1 and compare their values along each spoke in Chart 2.'],
    ['How did a club’s value share and points change across seasons?', 'Comparison over time. Compare pairs of values for the same club across seasons.', 'Select the club, enable Connected mode and choose a timeline range in Chart 1.'],
], [158, 156, CW - 314], gap=16)
heading('4 The solution')
para(excerpt('The dashboard is a web application', '4.1 The season scatterplot', [('for the charts and interactions, and Vite', 'for the charts and interactions and Vite')]))
heading('4.1 The season scatterplot', level=1, before=4)
para(excerpt('Each club-season is plotted', 'Club crests identify'))
para(excerpt('Club crests identify', 'A subtle dashed trend line', [('excentric labels appear beside it and thin lines connect', 'excentric labels appear beside it, and thin lines connect')]))
para(excerpt('A subtle dashed trend line', '4.2 The linked radar chart'))
end()

start('THE LINKED RADAR')
heading('4.2 The linked radar chart', level=1)
para(excerpt('Readers can select clubs by clicking', 'The radar uses a fixed'))
para(excerpt('The radar uses a fixed', 'Figure 1. Radar for'))
figure(4, 429, excerpt('Figure 1. Radar for', '3.3 Similar valuations'))
end()

start('WORKED EXAMPLE')
heading('4.3 Similar valuations, 13 points apart', level=1)
para(add_inline_markup(excerpt('Open the default 2025/26 view', 'Figure 2.', [('leave Trend line on and keep Show only selected off', 'leave the trend line on and keep Show only selected off')]), italic=('Show only selected',)), marked=True)
figure(5, 396, excerpt('Figure 2.', '2025/26 club-season Celta'))
table([
    ['2025/26 club-season', 'Celta de Vigo', 'Girona FC'],
    ['Squad value and league share', '€207.6m / 3.50%', '€199.2m / 3.35%'],
    ['League points (difference from fit)', '54 (+5.39)', '41 (−7.26)'],
    ['Squad continuity', '70.99%', '50.98%'],
    ['Value concentration', '28.34%', '39.16%'],
    ['Availability', '96.63%', '84.25%'],
    ['Goals minus xG per match', '+0.027', '−0.346'],
    ['xGA minus goals conceded per match', '+0.220', '+0.285'],
], [CW - 232, 116, 116], gap=5)
para(excerpt('Values are calculated from the bundled data.', 'Players who had also played', [('from least squares over all 20 teams', 'from a least-squares fit over all 20 teams')]), 'cap', gap=8)
para(excerpt('Players who had also played', '3.4 Following Girona', [
    ('Girona’s players.Celta', 'Girona’s players. Celta'),
    ('close to its xG while Girona', 'close to its xG, while Girona'),
    ('It points to three big differences worth investigating: Celta’s greater continuity from the previous season, higher player availability, and scoring closer to its expected goals.', 'Celta’s greater continuity from the previous season, higher player availability, and scoring closer to its expected goals are three differences worth investigating.'),
]))
end()

start('CONNECTED MODE AND LIMITATIONS')
heading('4.4 Following Girona across seasons', level=1)
para(excerpt('Keep Girona selected', 'Figure 3.', [
    ('display in the Connected scatterplot.', 'display in Connected mode.'),
    ('Trails appear for selected or hovered clubs, use colour progression and an arrow to show direction from the previous to the last season to see easier when is the last year, and bridge seasons outside LaLiga with dashed segments [2, 11].', 'Trails appear for selected or hovered clubs. Colour progression and an arrow show the direction from earlier to later seasons, making the final season easier to identify. Dashed segments bridge seasons outside LaLiga [1, 2, 11].'),
]))
figure(6, 377, excerpt('Figure 3.', '3.5 Limitations', [('In 2023/24 Girona', 'In 2023/24, Girona'), ('In 2024/25 it', 'In 2024/25, it')]))
heading('4.5 Limitations', level=1, before=3)
para(excerpt('The radar chart is designed', 'Group contributions', [
    ('Also in the connected scatterplot we recommend to have one club at a time or two but not more than that because if not it can get a bit messy.', 'In the connected scatterplot, we recommend showing one or two clubs at a time to keep their trajectories easy to follow.'),
]))
heading('5 Group contributions', before=5)
para('We worked jointly throughout the project, including framing the problem and choosing the views and factors. Within that shared work, Álvaro González Gamella focused on preprocessing both datasets and documenting their provenance. Pere Muñoz Figuerol focused on the React/D3 application, club crests and radar annotations. Pau Viñas Francisco focused on the factor prototypes, the relative-value axis, trails and linked selection. Faysal Badaoui Mahdad helped shape the analytical questions and decide how the two views would support them.')
end()

repo = 'https://github.com/peremunoz/data-vis-group23'
commit = '1178953cbae7f0667a63070fe19ef97505a4746e'
old_standings = 'https://github.com/salimt/football-datasets/blob/da9227e1f42baf74561324290dbf1ad2e3c00edd/datalake/transfermarkt/team_competitions_seasons/team_competitions_seasons.csv'
injury_records = 'https://github.com/withqwerty/availability-data/tree/5c6286c24dd58b3c9a6b4f5ccbd0c6e6466cb7dd/raw/ES1'
references = [
    ('Group 23 (2026). <i>Squad value vs league points.</i> Branch feat/chart2-sketch, commit 1178953.',
     [(f'{repo}/tree/{commit}', 'Project snapshot'), (f'{repo}/blob/{commit}/docs/data.md', 'Data provenance'), (f'{repo}/blob/{commit}/docs/decisions.md', 'Design decisions')]),
    ('Schulz, H.-J. (2026). <i>Data Visualization.</i> Aarhus University. Fall lectures 03 (basic and connected scatterplots), 05 (<i>Design Processes &amp; Data/Task Abstraction</i>, slides 24–28), 08 (multivariate views), and 09 (time-oriented data).',
     [('https://pure.au.dk/portal/en/courses/data-visualization/', 'Course')]),
    ('Andrienko, N., &amp; Andrienko, G. (2006). <i>Exploratory analysis of spatial and temporal data: A systematic approach.</i> Springer. Ch. 3, Tasks.',
     [('https://link.springer.com/chapter/10.1007/3-540-31190-4_3', 'Tasks chapter')]),
    ('Shneiderman, B. (1996). The eyes have it: A task by data type taxonomy for information visualizations. <i>Proceedings of the IEEE Symposium on Visual Languages.</i>',
     [('https://doi.org/10.1109/VL.1996.545307', 'DOI'), ('https://www.cs.umd.edu/~ben/papers/Shneiderman1996eyes.pdf', 'Author copy')]),
    ('CIES Football Observatory. <i>Digital Atlas.</i> Interactive squad composition and player demographics.',
     [('https://football-observatory.com/CIES-Football-Observatory-unveils-brand-new', 'Project description')]),
    ('Perin, C., Vuillemot, R., &amp; Fekete, J.-D. (2013). SoccerStories: A kick-off for visual soccer analysis. <i>IEEE Transactions on Visualization and Computer Graphics, 19</i>(12), 2506–2515.',
     [('https://romain.vuillemot.net/publis/infovis13-soccer-stories.pdf', 'Author manuscript')]),
    ('Transfermarkt. <i>Squad market values, market value definition and LaLiga standings.</i>',
     [('https://www.transfermarkt.com/navigation/mwdefinition', 'Valuation methodology'), ('https://www.transfermarkt.com/laliga/tabelle/wettbewerb/ES1/saison_id/2025', '2025/26 standings')]),
    ('salimt. <i>football-datasets.</i> Historical Transfermarkt team-competition-season data.',
     [(old_standings, 'Pinned standings CSV')]),
    ('Radar data sources. Understat-derived team totals and match archives for xG and xGA.',
     [('https://github.com/vibedatascience/understat_teams_aggregated', '2015/16–2024/25 totals'), ('https://www.xgtables.io/history/la-liga/2025/fixtures.csv', '2025/26 fixtures'), ('https://github.com/juanrules7/laliga-intelligence', 'Fallback archive'), (injury_records, 'Injury records')]),
    ('Cleveland, W. S., &amp; McGill, R. (1984). Graphical perception: Theory, experimentation, and application to the development of graphical methods. <i>Journal of the American Statistical Association, 79</i>(387), 531–554.',
     [('https://doi.org/10.1080/01621459.1984.10478080', 'DOI')]),
    ('Haroz, S., Kosara, R., &amp; Franconeri, S. L. (2016). The connected scatterplot for presenting paired time series. <i>IEEE Transactions on Visualization and Computer Graphics, 22</i>(9), 2174–2186.',
     [('https://doi.org/10.1109/TVCG.2015.2502587', 'DOI')]),
    ('Nielsen, J. S., &amp; Leal, M. V. (2020). <i>Visualizing Soccer Player Stats.</i> Aarhus University Data Visualization course project.',
     [('https://vis-au.github.io/student_projects/', 'Course project listing')]),
]
start('APPENDIX')
heading('Bibliography', gap=13)
for number, (details, links) in enumerate(references, 1):
    pdf.bookmarkHorizontalAbsolute(f'ref-{number}', y + 3)
    pdf.setFillColor(TEAL)
    pdf.setFont('Arial-Bold', 9.25)
    pdf.drawString(M, y - 10.1, f'[{number}]')
    linked_text = ' · '.join(link(url, hyphens(label)) for url, label in links)
    para(hyphens(details) + ' ' + linked_text, 'bib', gap=8, inset=26, marked=True)
end()
pdf.save()
print(f'Wrote {args.output.resolve()}')
