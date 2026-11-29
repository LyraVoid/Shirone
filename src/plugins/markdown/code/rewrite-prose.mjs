import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";

const parser = unified().use(remarkParse);

export function rewriteOutsideCode(source, rewrite) {
	let cursor = 0;
	let output = "";
	visit(parser.parse(source), ["code", "inlineCode"], ({ position }) => {
		const start = position.start.offset;
		const end = position.end.offset;
		output += rewrite(source.slice(cursor, start)) + source.slice(start, end);
		cursor = end;
	});
	return output + rewrite(source.slice(cursor));
}
