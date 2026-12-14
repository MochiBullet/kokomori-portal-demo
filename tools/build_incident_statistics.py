"""Extract the statistics worksheet's public layout and formula families, never its case rows."""
import argparse
import colorsys
import json
import re
import warnings
from collections import defaultdict
from xml.etree import ElementTree

from openpyxl import load_workbook
from openpyxl.formula.translate import Translator
from openpyxl.utils import get_column_letter


def rectangles(points):
    """Pack identical horizontal runs on consecutive rows into Excel ranges."""
    by_row = defaultdict(set)
    for row, col in points:
        by_row[row].add(col)
    active, result = {}, []
    for row in range(min(by_row), max(by_row) + 2):
        runs = []
        for col in sorted(by_row[row]):
            if runs and col == runs[-1][1] + 1:
                runs[-1] = (runs[-1][0], col)
            else:
                runs.append((col, col))
        for run in active.keys() - set(runs):
            start = active.pop(run)
            first = f"{get_column_letter(run[0])}{start}"
            last = f"{get_column_letter(run[1])}{row - 1}"
            result.append(first if first == last else f"{first}:{last}")
        for run in runs:
            active.setdefault(run, row)
    return result


def recipe(formula):
    f = re.sub(r"\s+", "", formula[1:])
    if f.startswith("IF("):
        branches = re.findall(r"COUNTIFS\(([^()]*)\)", f)
        def criteria(branch):
            words = branch.split(",")
            return [[column.split("!")[1].split(":")[0].strip("$"), value]
                    for column, value in zip(words[::2], words[1::2])]
        if len(branches) != 2 or not f.startswith('IF($A$1="",'):
            raise ValueError(f)
        a, b = map(criteria, branches)
        assert ['T', '1'] in a and ['T', '1'] in b and ['S', '$A$1'] in b
        return ["count", a[0][0], a[0][1], b[0][1], next((v for k, v in a if k == "H"), "")]
    match = re.fullmatch(r'COUNTIF\(データ!Q(\d+):Q(\d+),"([^"]+)"\)', f)
    if match:
        return ["allQ", int(match[1]), int(match[2]), match[3]]
    if f.startswith("SUM("):
        return ["sum", *re.findall(r"[A-Z]+\d+(?::[A-Z]+\d+)?", f)]
    if "/" in f:
        return ["ratio", *f.split("/")]
    if re.fullmatch(r"[A-Z]+\d+", f):
        return ["ref", f]
    raise ValueError(f)


def theme_colors(wb):
    root = ElementTree.fromstring(wb.loaded_theme)
    scheme = root.find(".//{*}clrScheme")
    colors = {x.tag.split("}")[-1]: next(iter(x)).get("lastClr", next(iter(x)).get("val")) for x in scheme}
    return [colors[k] for k in ["lt1","dk1","lt2","dk2",*(f"accent{i}" for i in range(1,7)),"hlink","folHlink"]]


def background(cell, palette):
    if cell.fill.patternType != "solid":
        return ""
    color = cell.fill.fgColor
    if color.type == "rgb":
        return "#" + color.rgb[-6:]
    if color.type != "theme":
        return ""
    rgb = palette[color.theme]
    h, l, s = colorsys.rgb_to_hls(*(int(rgb[i:i+2],16)/255 for i in (0,2,4)))
    t = color.tint
    l = l*(1+t) if t < 0 else l*(1-t)+t
    return "#" + "".join(f"{round(v*255):02x}" for v in colorsys.hls_to_rgb(h,l,s))


def extract(path):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        wb = load_workbook(path)
    data, stats, master = (wb[k] for k in ("データ","集計","リストマスタ"))
    labels, groups, styles = {}, {}, defaultdict(list)
    palette = theme_colors(wb)
    for row in stats.iter_rows(min_row=1, max_row=65, min_col=1, max_col=56):
        for c in row:
            if c.value is None:
                continue
            if c.data_type == "f":
                translated = Translator(c.value,origin=c.coordinate).translate_formula("HZ9000")
                if translated not in groups:
                    groups[translated] = [c.coordinate,recipe(c.value),[],re.sub(r"\s+", "", c.value)]
                groups[translated][2].append((c.row,c.column))
            else:
                labels[c.coordinate] = c.value.strip() if isinstance(c.value,str) else c.value
            style = (background(c,palette), bool(c.font.bold), c.alignment.textRotation in (90,180,255),
                     c.number_format if c.number_format in ("#", "0.0%") else "")
            if any(style): styles[style].append((c.row,c.column))
    num = sum(len(g[2]) for g in groups.values())
    assert num == sum(c.data_type == "f" for c in stats._cells.values())
    merges = sorted(str(r) for r in stats.merged_cells.ranges if r.min_row<=65 and r.min_col<=56)
    return {
        "headers":[str(data.cell(2,col).value).strip() for col in range(1,23)],
        "verticalColumns":[get_column_letter(col) for col in range(1,23) if data.cell(2,col).alignment.textRotation==255],
        "stripe":background(data["B4"],palette),
        "title":data["A1"].value,
        "serious":[master[f"F{i}"].value for i in range(1,4)],
        "labels":labels, "merges":merges,
        "formats":[[*style,rectangles(points)] for style,points in styles.items()],
        "formulas":[[origin,rule,rectangles(points),text] for origin,rule,points,text in groups.values()]
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook")
    parser.add_argument("output")
    args = parser.parse_args()
    spec = extract(args.workbook)
    compact = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    with open(args.output, "w", encoding="utf-8", newline="\n") as out:
        out.write("// Generated from the sheet layout, labels and formulas. No case records are included.\n")
        out.write("const incidentStatisticsMap = {\n")
        for index, (k,v) in enumerate(spec.items()):
            if k == "labels":
                body = "{\n" + ",\n".join("    "+compact(a)+": "+compact(b) for a,b in v.items()) + "\n  }"
            elif k in ("formulas","formats"):
                body = "[\n" + ",\n".join("    "+compact(row) for row in v) + "\n  ]"
            else:
                body = compact(v)
            out.write("  "+k+": "+body+(",\n" if index+1<len(spec) else "\n"))
        out.write("};\n")
