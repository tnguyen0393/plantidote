import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import type { Block, Inline } from "@/lib/markdown";

function InlineRun({ items }: { items: Inline[] }) {
  return items.map((item, index) => renderInline(item, index));
}

function renderInline(item: Inline, index: number): ReactNode {
  if (item.t === "text") return <Fragment key={index}>{item.v}</Fragment>;
  if (item.t === "strong") {
    return (
      <strong key={index}>
        <InlineRun items={item.c} />
      </strong>
    );
  }
  if (item.t === "em") {
    return (
      <em key={index}>
        <InlineRun items={item.c} />
      </em>
    );
  }
  if (item.href.startsWith("/")) {
    return (
      <Link key={index} href={item.href}>
        <InlineRun items={item.c} />
      </Link>
    );
  }
  return (
    <a key={index} href={item.href}>
      <InlineRun items={item.c} />
    </a>
  );
}

export default function MarkdownBody({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, index) => {
    if (block.t === "h") {
      const Tag = `h${block.level}` as "h1" | "h2" | "h3";
      return (
        <Tag key={index}>
          <InlineRun items={block.c} />
        </Tag>
      );
    }
    if (block.t === "p") {
      return (
        <p key={index}>
          <InlineRun items={block.c} />
        </p>
      );
    }
    if (block.t === "ul") {
      return (
        <ul key={index}>
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex}>
              <InlineRun items={item} />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <div className="table-scroll" key={index}>
        <table>
          <thead>
            <tr>
              {block.head.map((cell, cellIndex) => (
                <th key={cellIndex} scope="col">
                  <InlineRun items={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>
                    <InlineRun items={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  });
}
