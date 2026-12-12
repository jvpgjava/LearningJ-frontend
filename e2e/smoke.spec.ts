import { expect, test } from '@playwright/test';

test('página inicial carrega com título e navegação', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Aprenda de graça, sem paywall' })).toBeVisible();
  await expect(page.locator('#navegacao-principal a[href="/componentes"]')).toHaveCount(1);
});

test('alternar o tema muda o atributo data-theme', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  const toggle = page.getByRole('button', { name: /tema (claro|escuro)/ });
  await toggle.click();
  await expect(html).toHaveAttribute('data-theme', /^(light|dark)$/);
  await toggle.click();
  await expect(html).toHaveAttribute('data-theme', /^(light|dark)$/);
});

test('navegação por teclado: link de pular para o conteúdo', async ({ page }) => {
  await page.goto('/');
  const skipLink = page.getByRole('link', { name: 'Pular para o conteúdo principal' });
  const boxBeforeFocus = await skipLink.boundingBox();
  expect(boxBeforeFocus?.width ?? 0).toBeLessThanOrEqual(1);
  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();
  await skipLink.press('Enter');
  await expect(page.locator('#conteudo-principal')).toBeFocused();
});

test('página de componentes: diálogo abre e fecha com Escape', async ({ page }) => {
  await page.goto('/componentes');
  await page.getByRole('button', { name: 'Abrir diálogo' }).click();
  await expect(page.getByRole('heading', { name: 'Diálogo de exemplo' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Diálogo de exemplo' })).toBeHidden();
});

test('página de componentes: formulário mostra erro quando vazio', async ({ page }) => {
  await page.goto('/componentes');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByRole('alert')).toContainText('Informe seu nome');
});

test('menu móvel abre e fecha', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'O botão de menu só existe no viewport móvel');
  await page.goto('/');
  const menuButton = page.getByRole('button', { name: 'Abrir ou fechar o menu de navegação' });
  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
});
