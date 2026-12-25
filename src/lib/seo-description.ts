/**
 * Descriptions that import scripts generated from a pattern. They say nothing
 * about the piece, so public pages skip them and the admin scanner flags them.
 */
const TEMPLATES = [
  /পড়ুন সম্পূর্ণ পাঠ ও বিশ্লেষণ/u,
  /^Read .+ part of .+ on Thoughts Whatever\.?$/su,
];

export function isTemplateDescription(text: string) {
  const value = text.trim().normalize("NFC");
  return TEMPLATES.some((pattern) =>
    new RegExp(pattern.source.normalize("NFC"), pattern.flags).test(value));
}
