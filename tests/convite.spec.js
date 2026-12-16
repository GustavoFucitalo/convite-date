// @ts-check
import { test, expect } from "@playwright/test";
import path from "path";
import { pathToFileURL } from "url";

// Abre o index.html direto do disco, sem precisar de servidor
const convite = pathToFileURL(path.join(__dirname, "..", "index.html")).href;

test('clicar em "Sim" mostra "Muito obrigado!!"', async ({ page }) => {
  await page.goto(convite);

  const agradecimento = page.getByRole("heading", { name: "Muito obrigado!!" });

  // Antes do clique, o agradecimento fica escondido
  await expect(agradecimento).toBeHidden();

  await page.getByRole("button", { name: "Sim", exact: true }).click();

  // Depois do clique, ele aparece e a pergunta some
  await expect(agradecimento).toBeVisible();
  await expect(page.locator("#question-view")).toBeHidden();
});
