/* The letters inside an avatar, from a person's own name: the first letter of the first name and the first
   letter of the second, and a name of one word gives its first two letters. One rule, so the same person has
   the same face on the profile, in the feed and in the panels. */
/* A leading «ال» is the article, not the name, so «مصطفى الجوهري» reads م ج and «عبد الرحمن» reads ع ر. */
const bare = (w: string) => (w.length > 2 && w.startsWith('ال') ? w.slice(2) : w);

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).map(bare).filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return parts[0].slice(0, 1) + parts[1].slice(0, 1);
}
