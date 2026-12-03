import { Fragment, type ReactNode } from "react";

/** Renders `<tag>text</tag>` spans of a translated string through the matching renderer. */
export function rich(template: string, tags: Record<string, (text: string) => ReactNode>): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of template.matchAll(/<(\w+)>(.*?)<\/\1>/g)) {
    if (match.index > last) nodes.push(template.slice(last, match.index));
    const render = tags[match[1]];
    nodes.push(<Fragment key={match.index}>{render ? render(match[2]) : match[2]}</Fragment>);
    last = match.index + match[0].length;
  }
  if (last < template.length) nodes.push(template.slice(last));
  return nodes;
}
