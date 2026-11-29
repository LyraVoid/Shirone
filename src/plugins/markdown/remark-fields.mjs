import { rewriteOutsideCode } from "./code/rewrite-prose.mjs";

const FIELD_OPENER =
	/^([\t ]*(?:>[\t ]*)*)(:{3,})[\t ]*(field(?:-group)?)(?:[\t ]+([^\r\n]*)|(?=\r?$))/gim;

/** Normalizes spaced field containers for the directive parser. */
export function remarkFields() {
	const parser = this.parser;
	this.parser = function parseFields(source) {
		if (typeof source !== "string" || !source.includes("field"))
			return parser(source);
		const normalized = rewriteOutsideCode(source, (text) =>
			text.replace(
				FIELD_OPENER,
				(_match, prefix, marker, field, value = "") => {
					const rest = value.trim();
					const name = field.toLowerCase();
					if (name === "field-group" || !rest)
						return `${prefix}${marker}${name}`;
					if (rest.startsWith("{") || rest.startsWith("["))
						return `${prefix}${marker}${name}${rest}`;
					return `${prefix}${marker}${name}{name="${rest.replaceAll('"', "&quot;")}"}`;
				},
			),
		);
		return parser(normalized);
	};
}
