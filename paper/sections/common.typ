// Values shared by the section files, all read from the experiment summary.
#let S = json("../data/summary.json")
#let C = S.conditions
#let by(key) = C.find(c => c.key == key)
#let sel(key) = S.selection.find(s => s.key == key)
#let f(x, d: 2) = {
  let v = calc.round(float(x), digits: d)
  let s = str(v)
  // Pad to d decimals so columns line up.
  if d > 0 {
    let parts = s.split(".")
    let frac = if parts.len() > 1 { parts.at(1) } else { "" }
    parts.at(0) + "." + frac + "0" * (d - frac.len())
  } else { s }
}
#let sf(x, d: 2) = if float(x) > 0 { "+" + f(x, d: d) } else { f(x, d: d).replace("-", "−") }
#let pct(x) = str(calc.round(float(x) * 100)) + "%"
#let usd(x, d: 3) = "$" + f(x, d: d)
#let ratio(a, b) = f(float(a) / float(b), d: 1) + "×"
#let ci(r, d: 2) = [#sf(r.mean, d: d) \[#sf(r.low, d: d), #sf(r.high, d: d)\]]
// Whole numbers with thousands separators.
#let commas(n) = {
  let s = str(int(calc.round(float(n))))
  let out = ""
  for (i, c) in s.clusters().enumerate() {
    if i > 0 and calc.rem(s.len() - i, 3) == 0 { out += "," }
    out += c
  }
  out
}

// IEEE tables: three rules and no shading; the template sets 8 pt text and the caption.
#let ieee-table(columns, header, rows, align: left + horizon) = table(
  columns: columns,
  align: align,
  stroke: none,
  inset: (x: 3.5pt, y: 2.4pt),
  table.hline(stroke: 0.8pt),
  table.header(..header),
  table.hline(stroke: 0.5pt),
  ..rows.flatten(),
  table.hline(stroke: 0.8pt),
)
#let muted(body) = text(fill: luma(95), body)
