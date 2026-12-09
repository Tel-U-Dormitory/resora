import { createCn } from "cn/config";

/**
 * Class merge aware of the DS v2 type roles (apps/web/src/styles/ds-tokens.css).
 * Without this, `text-caption` and similar roles are read as text colours and
 * dropped when merged with a colour such as `text-muted-foreground`.
 */
export const cn = createCn({
	extend: {
		classGroups: {
			"font-size": [
				{
					text: [
						"display",
						"headline",
						"title",
						"subtitle",
						"body",
						"support",
						"label",
						"caption",
						"action",
						"metric",
					],
				},
			],
		},
	},
});
