import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const fixture = fileURLToPath(
  new URL(
    "../../backend/tests/fixtures/transactions_with_errors.csv",
    import.meta.url,
  ),
);

test("sign in, import a file, explore the graph and find a path", async ({
  page,
}) => {
  test.skip(
    !email || !password,
    "Set E2E_EMAIL and E2E_PASSWORD (see make e2e).",
  );

  // Sign in.
  await page.goto("/");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Datasets", exact: true }),
  ).toBeVisible();

  // Create a dataset and upload the file with the suggested column mapping.
  await page.goto("/datasets/new");
  await page.getByLabel("Name").fill(`e2e-${Date.now()}`);
  await page.getByRole("button", { name: "Create dataset" }).click();
  await page.getByLabel("CSV file").setInputFiles(fixture);
  await page.getByRole("button", { name: "Upload file" }).click();

  // Process it and wait for the import to finish.
  await page.getByRole("button", { name: "Process dataset" }).click();
  await expect(
    page.getByRole("link", { name: "Explore the graph" }),
  ).toBeVisible({
    timeout: 60_000,
  });
  await expect(
    page.getByRole("heading", { name: "Rejected rows" }),
  ).toBeVisible();

  // Explore: open account A, see its neighbours in the picture and as a table.
  await page.getByRole("link", { name: "Explore the graph" }).click();
  await page.getByRole("button", { name: "Explore A", exact: true }).click();
  await expect(
    page.getByRole("img", { name: /Graph of 3 accounts and 3 transactions/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Selected account" }),
  ).toContainText("A");
  await page.getByRole("button", { name: "Show as table" }).click();
  await expect(
    page
      .getByRole("table", { name: "Transactions in this view" })
      .getByRole("row"),
  ).toHaveCount(4);

  // Timeline: totals stay separate per currency.
  await page.getByRole("link", { name: "Timeline" }).click();
  await expect(page.getByText(/Total in this range/)).toContainText("EUR");
  await expect(page.getByText(/Total in this range/)).toContainText("USD");

  // Paths: money went A to B (1 Jan) and then B to C (14 Jan).
  await page.getByRole("link", { name: "Paths" }).click();
  await page.getByLabel("From account").fill("A");
  await page.getByLabel("To account").fill("C");
  await page.getByRole("button", { name: "Find paths" }).click();
  await expect(page.getByText("1 path found")).toBeVisible();
  await expect(page.getByRole("article", { name: "Path 1" })).toContainText(
    "2 transactions",
  );
});
