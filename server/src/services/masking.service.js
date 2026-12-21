import { AppError } from "../utils/AppError.js";

export function maskText(text, findings) {
  const ordered = [...findings].sort((a, b) => a.start - b.start);
  let previousEnd = 0;
  for (const finding of ordered) {
    if (
      !Number.isInteger(finding.start) ||
      !Number.isInteger(finding.end) ||
      finding.start < previousEnd ||
      finding.start < 0 ||
      finding.end <= finding.start ||
      finding.end > text.length ||
      typeof finding.type !== "string"
    ) {
      throw new AppError(500, "Privacy pipeline returned invalid detection spans");
    }
    previousEnd = finding.end;
  }

  const replacements = new Map();
  const tokens = [];
  const usedTokens = new Set();
  let tokenIndex = 0;
  for (let index = 0; index < ordered.length; index += 1) {
    let token;
    do {
      token = `__PG_MASK_${tokenIndex}__`;
      tokenIndex += 1;
    } while (text.includes(token) || usedTokens.has(token));
    usedTokens.add(token);
    tokens.push(token);
  }

  let maskedText = text;
  for (let index = ordered.length - 1; index >= 0; index -= 1) {
    const finding = ordered[index];
    const token = tokens[index];
    replacements.set(token, text.slice(finding.start, finding.end));
    maskedText = `${maskedText.slice(0, finding.start)}${token}${maskedText.slice(finding.end)}`;
  }
  return { maskedText, replacements };
}

export function restoreText(text, replacements) {
  return text.replace(/__PG_MASK_\d+__/g, (token) => replacements.get(token) ?? token);
}
