# Anyminus Karaoke — обязательные правила фирменной графики

Решение владельца от 30.11.2026. Применяется ко всем разработчикам, дизайнерам, AI-ассистентам и подрядчикам проекта. Историческая графика не является разрешением на повторное использование устаревших знаков.

## Единственные источники

- `Anyminus_Brandbook.pdf` — Brandbook v1.2, 30.11.2026: визуальная идентичность, геометрия, правила применения, палитра и типографика.
- `Anyminus_Media_Kit.pdf` — Media Kit v1.2, 30.11.2026: мастер-ассеты, иконки платформ, социальные шаблоны, видео и форматы экспорта.
- Оба PDF доступны в материалах проекта AnyMinus. Перед работой открыть актуальные версии обоих документов и найти исходный мастер в рабочем Figma-файле/утверждённых экспортных материалах. При выпуске новой утверждённой версии обновить ссылки и эту страницу.
- Исходный цветной PNG — эталон сложного градиента. Официальный SVG v1.2 — масштабируемая реконструкция, не попиксельный дубликат PNG. Доступные проверенные копии SVG: [motion-design/public/logo-v1.2.svg](https://github.com/anyminus/app/blob/motion-design/public/logo-v1.2.svg) и [копия в main](releases/assets/v0.8.0-logo.svg) (одинаковый Git blob `0968e90b6ef3d376db4b12aa92cca4ad8d865adf` на дату решения). Не использовать SVG вместо цветового PNG-эталона, если требуется точное совпадение исходного цвета.

## Обязательные требования

1. Использовать только предоставленные фирменные исходники и утверждённые шаблоны; не генерировать, не рисовать заново и не имитировать логотип, даже по словесному описанию или референсу. Не использовать альтернативные знаки, отдельный минус, самодельные монограммы, произвольные цвета, контуры, тени или эффекты.
2. Сохранять пропорции, геометрию, исходные цвета, читаемость и охранное поле. Не растягивать, не поворачивать знак, не перекрашивать и не обрезать его. Использовать только разрешённые цветные/монохромные варианты и контрастную подложку.
3. Разрешены техническое масштабирование, экспорт форматов и размещение на подложке согласно медиакиту без изменения самого знака. Любое новое фирменное графическое решение — только по брендбуку и с утверждением владельца, если оно выходит за пределы уже утверждённых вариантов. Предложенные в PDF v1.2 стандарты, отмеченные как требующие утверждения, не считать автоматически утверждёнными.
4. Правило распространяется на Mini App, iOS, Android, CarPlay, Web/PWA, desktop, GitHub (README, аватары, релизы), архитектурный сайт, Storybook, видео и водяные знаки, соцсети, рекламные материалы, презентации и анимацию.
5. Если источник недоступен, версия неясна или документы расходятся — не подменять его выдуманным графическим элементом. Запросить актуальный мастер или решение владельца; не публиковать непроверенную графику.

## Экспорт

- iOS: PNG 1024 × 1024, непрозрачный квадрат без предварительного скругления; фон v1.3 по утверждённому стандарту ниже. Скругляет ОС.
- Android: магазин 512 × 512; отдельные adaptive foreground/background и monochrome согласно медиакиту.
- Web/PWA и desktop: форматы и safe zones из медиакита; не заменять оригинал производным экспортом.
- Видео: официальный цветной или разрешённый белый знак в безопасной зоне, не перекрывая караоке-текст и элементы соцсетей. В экспортируемом видео знак не зеркалируется вместе с камерой.
- Социальные сети: использовать шаблоны медиакита и учитывать обрезку платформой.

## Интерфейс — обязательно Storybook

[Storybook](https://anyminus.github.io/app/storybook/) и [дизайн-система](design-system.md) — обязательный процесс разработки UI. Сначала существующие компоненты и истории, затем новая/изменённая история с необходимыми состояниями, проверка и интеграция в приложение. Не изменять палитру интерфейса автоматически по маркетинговой палитре. Проверять темы, размеры экрана, локализацию, интерактивность и доступность; запускать Storybook build, UI/visual tests и релевантные E2E. Исключения только с явным согласованием владельца.

## Перед публикацией

Зафиксировать версию источника и путь к мастер-ассету; сверить знак с оригиналом, пропорции, фон, формат, safe zone и конечный размер. Проверить графику в реальном контексте размещения, а UI — в Storybook и приложении. Не объявлять проверки пройденными без фактического результата.


## App Icons — официальный набор v1.2

Обязательные источники: Brandbook и Media Kit, v1.2 от 30.11.2026. Единственный используемый знак — [официальный SVG](../public/icons/logo-v1.2.svg), Git blob 0968e90b6ef3d376db4b12aa92cca4ad8d865adf; исходный цветной PNG медиакита остаётся эталоном цвета. Не генерировать и не перерисовывать логотип.

| Назначение | Ресурс |
|---|---|
| Web/Mini App | favicon SVG/ICO/PNG; Apple Touch Icon 180 px |
| PWA/ярлык | manifest.webmanifest, PNG 192/512, отдельный maskable 192/512 |
| iOS/iPadOS | непрозрачный 1024 PNG, AppIcon.appiconset; скругляет ОС |
| Android | Google Play 512, legacy launcher, adaptive foreground 108 dp, фон v1.3 |
| CarPlay/Android Auto | иконка соответствующего нативного приложения; экспорт для макетов |
| Desktop | Windows ICO, macOS ICNS, Linux hicolor |
| Telegram/GitHub | квадратный аватар с запасом для круговой обрезки; загрузка вручную в сервис |
| Splash/внутренний знак | прозрачный официальный SVG/PNG; монохром только после согласования |

Подложка v1.3 #101019 с фиолетовыми угловыми пятнами, исходные пропорции, без предварительной маски для iOS. Maskable: знак внутри окружности радиусом 40% стороны; Android adaptive: центральная безопасная окружность 66 dp из 108 dp. Не заменять Lucide-пиктограммы интерфейса логотипом. Все изменения видимого UI по-прежнему через Storybook; эта задача добавляет только платформенные метаданные и ресурсы, без изменения экранов.

Экспорт: `npm run icons:generate` автоматически перед dev/build; публичные ресурсы в `public/icons/generated/`. `npm run icons:native` создаёт отдельные ресурсы в `generated-icons/`, не включает их в веб-бандл. Для точного растра утверждённой иконки v1.3: `npm run icons:native -- --master /path/to/Anyminus-icon-1024.png`. По умолчанию PNG технически рендерится из официального SVG и не гарантирует попиксельное совпадение исходного PNG. Не активировать optional monochrome без согласования. Нативные проекты, системные аватары и магазины не публикуются автоматически; веб-хост остаётся технической основой Mini App.

Проверено локально: генератор Node 22 + sharp 0.34.1, 109 PNG, ICO/ICNS, читаемость и безопасные зоны. CI/Pages и реальные iOS/Android сборки ещё не подтверждены.


## Icon presentation v1.3 — approved 2026-12-01

The owner approved a dark app-matched base (#101019, existing .app --base) with two soft violet #8837F8 radial glows at upper-left and lower-right, each 55% peak opacity and fading to zero at 60% radius. This replaces the old solid-black icon background in the v1.2 Brandbook/Media Kit; the official logo SVG v1.2 remains unchanged (Git blob 0968e90b6ef3d376db4b12aa92cca4ad8d865adf). Only icon presentation is v1.3, not application semver. Use [the exact composed icon](../src/brand/app-icon-v1.3.svg). Full-color icon and platform background layers use the same backdrop; transparent foregrounds, watermarks and optional monochrome remain unchanged. Preserve safe zones and OS masks. No change to theme palette or functional UI icons. Storybook AppIconsV13 includes actual shared AppBrandIcon and both surfaces; home header uses the same SVG. Technical raster exports via icons:generate/icons:native, including Android adaptive background PNG and Icon Composer background layer. PNG is RGB without pre-rounded corners. Native builds and external bot/GitHub avatar replacement require separate platform actions. CI and device acceptance pending. Original PDF v1.2 remains a historical source; this dated amendment supersedes its solid-black icon instruction only. Other brand standards remain in force.

## Owner-approved shortcut illustration (04.12.2026)
Specific owner exception for the exact generated instructional GIF approved in the shortcut-dialog conversation and subsequently authorized for publication. `src/brand/home-shortcut-animation-v1.gif` (Git blob eac92457cca6523b5990f8675e8cb20d1c309bc7) is used only as a conceptual in-dialog animation; its last-frame poster `src/brand/home-shortcut-poster-v1.jpg` (43c4ddd50081aa3f04f926e5133fff5aa12b4442) is the reduced-motion equivalent. This approval does not authorize replacing any official master, app icon, watermark or other brand asset, or generating new logo variants. No logo editing or new artwork in the publication commit.
