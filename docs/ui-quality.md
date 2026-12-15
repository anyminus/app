# Качество интерфейса AnyMinus

Выберите затронутый сценарий по [правилам UX](product-ux-review.md#процесс). Состав проверок Pages определяет [CI](ci-policy.md). Проверяйте доступность, локализацию и геометрию в ходе реализации. Повторный ручной проход по всем экранам для локального исправления не требуется.

- В приложении Storybook, сравнение эталонных снимков и обновление baseline приостановлены. Сохраните stories и инструменты для ручной работы. Не используйте исторические исключения или прежние инструкции восстановления. Проверка матрицы приложения не подтверждает сравнение снимков.
- В полном режиме проверяйте базовую матрицу приложения. Расширенный набор выполняется при формальном релизе или явном запросе. Другие режимы определяет workflow. Не снижайте пороги и не удаляйте проверки ради успешной сборки.
- Правила проверки отдельно разрабатываемой панели сохраняются. Установка готового комплекта панели проверяет состав и изоляцию.
- Результаты CI и опыт на реальном iPhone, Android или в Telegram указывайте раздельно. Для приёмки на устройстве используйте применимые пункты ниже.

## Accessibility acceptance checklist — device pass still required
- Navigate Home → search → track → player → profile → settings; verify focus order, selected tabs, control names, native back, dialog focus containment/restoration and status/alert semantics using automated tests and keyboard checks. Verify no hidden or duplicate focusable controls. Dedicated device screen-reader acceptance is excluded by owner decision 2026-12-02.
- At 100/125/150/200% interface text, both themes, short and long translated names: check reflow, no clipped primary actions, reachable navigation, safe areas, scrollable dialogs, independent lyric text size and video overlay. Check 320/390/540/768 widths. Verify touch targets including compact mixer and recording results; log any exceptions with measured geometry and alternative action.
- Test artwork with white/black/highly saturated covers, blocked thumbnail CORS, prefers-reduced-motion and increased contrast; inspect active and adjacent lyric readability. Check continuous recording, audio routing and power/performance. Automated geometry and math are not a real assistive technology or physical device test. Record device/OS/Telegram version, scenario, actual observation, pass/fail and screenshot where useful.

Прежние снимки, инциденты и правила работы с ними доступны в [истории](https://github.com/anyminus/app/blob/6c25704745eaee1d3c18720c84355637af35f28c/docs/ui-quality.md).
