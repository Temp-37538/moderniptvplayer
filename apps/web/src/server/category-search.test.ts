import assert from "node:assert/strict";
import test from "node:test";
import { searchInCategory } from "./category-search.ts";

type Row = { id: string; name: string };

function toSearchItem(row: Row) {
	return { id: row.id, name: row.name, categoryId: "c1" };
}

test("an exact title far down the category is found and ranked first", () => {
	const items: Row[] = Array.from({ length: 1500 }, (_, index) => ({
		id: String(index),
		name: `The Movie ${index}`,
	}));
	items[900] = { id: "900", name: "Heat" };
	items.push({ id: "1500", name: "Heat 2" });

	const result = searchInCategory({
		query: "heat",
		limit: 20,
		items,
		toSearchItem,
	});

	assert.deepEqual(
		result.items.map((item) => item.name),
		["Heat", "Heat 2"],
	);
});

test("the best matches win over the first matches found", () => {
	const items: Row[] = [
		...Array.from({ length: 30 }, (_, index) => ({
			id: `other-${index}`,
			name: `Another the ${index}`,
		})),
		{ id: "exact", name: "The" },
	];

	const result = searchInCategory({
		query: "the",
		limit: 5,
		items,
		toSearchItem,
	});

	assert.equal(result.items.length, 5);
	assert.equal(result.items[0]?.id, "exact");
});
