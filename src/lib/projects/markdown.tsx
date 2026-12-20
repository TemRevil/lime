import { createElement, type ReactNode } from "react";

/**
 * A deliberately small markdown renderer for project descriptions typed in the dashboard.
 *
 * It returns React nodes and never touches `dangerouslySetInnerHTML`: raw HTML in the source
 * shows up as literal text, so a description cannot inject markup or scripts. Supported:
 * headings, paragraphs, line breaks, fenced code, blockquotes, ordered/unordered lists,
 * horizontal rules, bold, italic, strikethrough, inline code and http(s)/mailto links.
 */

type Block =
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: "paragraph"; text: string }
  | { type: "code"; code: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "quote"; text: string }
  | { type: "rule" };

const FENCE_OPEN = /^\s{0,3}```[^`]*$/;
const FENCE_CLOSE = /^\s{0,3}```\s*$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const UNORDERED = /^\s{0,3}[-*+]\s+(.*)$/;
const ORDERED = /^\s{0,3}\d+[.)]\s+(.*)$/;

function startsBlock(line: string): boolean {
  return (
    FENCE_OPEN.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    UNORDERED.test(line) ||
    ORDERED.test(line)
  );
}

function takeList(lines: string[], start: number, ordered: boolean): { items: string[]; next: number } {
  const pattern = ordered ? ORDERED : UNORDERED;
  const items: string[] = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    const match = pattern.exec(line);
    if (match) {
      items.push(match[1].trim());
      i++;
      continue;
    }
    if (line.trim() === "") break;
    // Indented continuation of the previous item.
    if (items.length > 0 && /^\s{2,}\S/.test(line)) {
      items[items.length - 1] += `\n${line.trim()}`;
      i++;
      continue;
    }
    break;
  }
  return { items, next: i };
}

/** Split markdown source into block tokens. Never interprets raw HTML. */
export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i++;
      continue;
    }

    if (FENCE_OPEN.test(line)) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !FENCE_CLOSE.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // the closing fence
      blocks.push({ type: "code", code: code.join("\n") });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const level = Math.min(6, heading[1].length) as 1 | 2 | 3 | 4 | 5 | 6;
      blocks.push({ type: "heading", level, text: heading[2].trim() });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: "rule" });
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const quote: string[] = [];
      while (i < lines.length) {
        const match = QUOTE.exec(lines[i]);
        if (!match) break;
        quote.push(match[1]);
        i++;
      }
      blocks.push({ type: "quote", text: quote.join("\n").trim() });
      continue;
    }

    if (UNORDERED.test(line) || ORDERED.test(line)) {
      const ordered = ORDERED.test(line);
      const { items, next } = takeList(lines, i, ordered);
      blocks.push({ type: "list", ordered, items });
      i = next;
      continue;
    }

    const paragraph: string[] = [line];
    i++;
    while (i < lines.length && lines[i].trim() !== "" && !startsBlock(lines[i])) {
      paragraph.push(lines[i]);
      i++;
    }
    blocks.push({ type: "paragraph", text: paragraph.join("\n").trim() });
  }

  return blocks;
}

/** Only explicit web/mail links become anchors; anything else (javascript:, data:, relative tricks) stays text. */
export function safeHref(raw: string): string | null {
  const url = raw.trim();
  return /^(https?:\/\/|mailto:)/i.test(url) ? url : null;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let plain = "";
  let i = 0;

  const flush = () => {
    if (plain) {
      nodes.push(plain);
      plain = "";
    }
  };
  const push = (node: ReactNode) => {
    flush();
    nodes.push(node);
  };

  while (i < text.length) {
    const rest = text.slice(i);
    let match: RegExpExecArray | null;

    // Backslash escape: the next punctuation character is literal.
    if ((match = /^\\([\\`*_{}\[\]()#+\-.!~>])/.exec(rest))) {
      plain += match[1];
      i += match[0].length;
      continue;
    }

    // Inline code: content is literal, no nested markdown.
    if ((match = /^`([^`\n]+)`/.exec(rest))) {
      push(<code key={`${keyPrefix}-code-${i}`}>{match[1]}</code>);
      i += match[0].length;
      continue;
    }

    // Bold (**text** or __text__).
    if ((match = /^\*\*(?=\S)([\s\S]*?\S)\*\*/.exec(rest))) {
      push(<strong key={`${keyPrefix}-strong-${i}`}>{renderInline(match[1], `${keyPrefix}-sb-${i}`)}</strong>);
      i += match[0].length;
      continue;
    }
    if (
      (i === 0 || !/\w/.test(text[i - 1])) &&
      (match = /^__(?=\S)([\s\S]*?\S)__(?!\w)/.exec(rest))
    ) {
      push(<strong key={`${keyPrefix}-strong-${i}`}>{renderInline(match[1], `${keyPrefix}-sb-${i}`)}</strong>);
      i += match[0].length;
      continue;
    }

    // Strikethrough.
    if ((match = /^~~(?=\S)([\s\S]*?\S)~~/.exec(rest))) {
      push(<del key={`${keyPrefix}-del-${i}`}>{renderInline(match[1], `${keyPrefix}-sd-${i}`)}</del>);
      i += match[0].length;
      continue;
    }

    // Italic (*text* or _text_; underscores only at word boundaries so snake_case stays intact).
    if ((match = /^\*(?=\S)([^*\n]*?\S)\*/.exec(rest))) {
      push(<em key={`${keyPrefix}-em-${i}`}>{renderInline(match[1], `${keyPrefix}-se-${i}`)}</em>);
      i += match[0].length;
      continue;
    }
    if (
      (i === 0 || !/\w/.test(text[i - 1])) &&
      (match = /^_(?=\S)([^_\n]*?\S)_(?!\w)/.exec(rest))
    ) {
      push(<em key={`${keyPrefix}-em-${i}`}>{renderInline(match[1], `${keyPrefix}-se-${i}`)}</em>);
      i += match[0].length;
      continue;
    }

    // Link: [label](url). Unsafe URLs stay as written, with no anchor.
    if ((match = /^\[([^\]\n]+)\]\(([^)\s]+)\)/.exec(rest))) {
      const href = safeHref(match[2]);
      if (href) {
        push(
          <a key={`${keyPrefix}-a-${i}`} href={href} target="_blank" rel="noopener noreferrer">
            {renderInline(match[1], `${keyPrefix}-sl-${i}`)}
          </a>,
        );
      } else {
        plain += match[0];
      }
      i += match[0].length;
      continue;
    }

    // A single newline inside a paragraph stays a line break (descriptions are typed in a textarea).
    if (rest[0] === "\n") {
      push(<br key={`${keyPrefix}-br-${i}`} />);
      i++;
      continue;
    }

    // Plain text run up to the next character that could start inline markdown.
    if ((match = /^[^\\`*_~\[\]\n]+/.exec(rest))) {
      plain += match[0];
      i += match[0].length;
      continue;
    }

    plain += rest[0];
    i++;
  }

  flush();
  return nodes;
}

/** Render markdown source to safe React nodes. */
export function renderMarkdown(source: string): ReactNode {
  return parseMarkdown(source).map((block, index) => {
    switch (block.type) {
      case "heading":
        return createElement(`h${block.level}`, { key: index }, renderInline(block.text, `h${index}`));
      case "paragraph":
        return <p key={index}>{renderInline(block.text, `p${index}`)}</p>;
      case "code":
        return (
          <pre key={index}>
            <code>{block.code}</code>
          </pre>
        );
      case "list": {
        const items = block.items.map((item, itemIndex) => (
          <li key={itemIndex}>{renderInline(item, `l${index}-${itemIndex}`)}</li>
        ));
        return block.ordered ? <ol key={index}>{items}</ol> : <ul key={index}>{items}</ul>;
      }
      case "quote":
        return <blockquote key={index}>{renderInline(block.text, `q${index}`)}</blockquote>;
      case "rule":
        return <hr key={index} />;
    }
  });
}
