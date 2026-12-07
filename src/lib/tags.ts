/** A tag always gets the same soft colour: hue from a hash of the name, fixed lightness so dark text stays readable. */
export function tagColor(tag: string) {
  let h = 0
  for (const c of tag.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360
  return { background: `hsl(${h} 55% 88%)`, color: `hsl(${h} 45% 22%)`, borderColor: `hsl(${h} 40% 72%)`, hue: h }
}
