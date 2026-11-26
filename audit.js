// Подключаем необходимые библиотеки
const fs = require("fs");
const path = require("path");
const cheerio = require("cheerio");
const axios = require("axios");

// Получаем адрес сайта из командной строки
const sitePath = process.argv[2];

if (!sitePath) {
    console.log("Ошибка: укажите путь к папке или URL сайта.");
    process.exit(1);
}

// Переменные для HTML и CSS
let html = "";
let css = "";
let projectPath = "";

// Проверяем, передан ли URL
async function loadSite() {
    if (/^https?:\/\//i.test(sitePath)) {
        try {
            console.log("Загружаем сайт...");

            const response = await axios.get(sitePath);
            html = response.data;

            const $temp = cheerio.load(html);
            const cssUrl = $temp('link[rel="stylesheet"]')
                .first()
                .attr("href");

            if (cssUrl) {
                const fullCssUrl = new URL(cssUrl, sitePath).href;
                const cssResponse = await axios.get(fullCssUrl);
                css = cssResponse.data;
            }

            console.log("Сайт успешно загружен!");
        } catch (error) {
            console.log("Ошибка загрузки сайта: " + error.message);
            process.exit(1);
        }
    } else {
        projectPath = sitePath;

        if (!fs.existsSync(projectPath) ||
            !fs.statSync(projectPath).isDirectory()) {
            console.log("Ошибка: указанная папка не найдена.");
            process.exit(1);
        }

        const htmlPath = path.join(projectPath, "index.html");

        if (!fs.existsSync(htmlPath)) {
            console.log("Ошибка: в папке нет файла index.html.");
            process.exit(1);
        }

        html = fs.readFileSync(htmlPath, "utf8");

        const cssPath = path.join(projectPath, "style.css");

        if (fs.existsSync(cssPath)) {
            css = fs.readFileSync(cssPath, "utf8");
            console.log("CSS-файл успешно загружен!");
        } else {
            console.log("CSS-файл не найден.");
        }
    }

    // Загружаем HTML для анализа
    const $ = cheerio.load(html);

    console.log("Файл сайта успешно загружен!");

    // Здесь начинается остальной код анализа


// Создаём список найденных проблем
const issues = [];

// Проверяем title
const title = $("title").text().trim();

if (title) {
    console.log("✓ Заголовок страницы (title): " + title);
} else {
    issues.push("Отсутствует заголовок страницы (title)");
}

// Проверяем meta description
const description = $('meta[name="description"]').attr("content");

if (description) {
    console.log("✓ Meta description найден");
} else {
    issues.push("Отсутствует meta description");
}
// Проверяем Open Graph
const ogTitle = $('meta[property="og:title"]').attr("content");
const ogDescription = $('meta[property="og:description"]').attr("content");
const ogImage = $('meta[property="og:image"]').attr("content");

if (!ogTitle) {
    issues.push("Отсутствует Open Graph og:title");
} else {
    console.log("✓ Open Graph og:title найден");
}

if (!ogDescription) {
    issues.push("Отсутствует Open Graph og:description");
} else {
    console.log("✓ Open Graph og:description найден");
}

if (!ogImage) {
    issues.push("Отсутствует Open Graph og:image");
} else {
    console.log("✓ Open Graph og:image найден");
}

// Проверяем главный заголовок h1
const h1 = $("h1");

if (h1.length === 1) {
    console.log("✓ Найден один главный заголовок h1");
} else if (h1.length === 0) {
    issues.push("На странице отсутствует заголовок h1");
} else {
    issues.push("На странице несколько заголовков h1");
}

// Проверяем изображения
const images = $("img");

let imagesWithoutAlt = 0;

images.each((index, image) => {
    const alt = $(image).attr("alt");

    // Если атрибута alt вообще нет — это ошибка
    if (alt === undefined) {
        imagesWithoutAlt++;
    }
});

if (images.length === 0) {
    console.log("На странице нет изображений");
} else {
    console.log("Всего изображений: " + images.length);

    if (imagesWithoutAlt === 0) {
        console.log("✓ У всех изображений есть атрибут alt");
    } else {
        issues.push(
            "Изображений без атрибута alt: " + imagesWithoutAlt
        );
    }
}
// Проверяем ссылки
const links = $("a");

let linksWithoutHref = 0;
let insecureLinks = 0;
let unsafeTargetLinks = 0;

links.each((index, link) => {
    const href = $(link).attr("href");
    const target = $(link).attr("target");
    const rel = $(link).attr("rel") || "";

    // Проверяем наличие адреса
    if (!href) {
        linksWithoutHref++;
    }

    // Проверяем внешние ссылки
    if (href && /^http:\/\//i.test(href)) {
        insecureLinks++;
    }

    // Проверяем ссылки, открывающиеся в новой вкладке
    if (
        target === "_blank" &&
        !rel.split(/\s+/).includes("noopener")
    ) {
        unsafeTargetLinks++;
    }
});

// Выводим результаты
console.log("Всего ссылок: " + links.length);

if (linksWithoutHref > 0) {
    issues.push("Ссылок без href: " + linksWithoutHref);
} else {
    console.log("✓ У всех ссылок есть href");
}

if (insecureLinks > 0) {
    issues.push("Ссылок с незащищённым HTTP: " + insecureLinks);
} else {
    console.log("✓ Незащищённых HTTP-ссылок не найдено");
}

if (unsafeTargetLinks > 0) {
    issues.push(
        "Ссылок target='_blank' без rel='noopener': " +
        unsafeTargetLinks
    );
} else {
    console.log("✓ Опасных ссылок с target='_blank' не найдено");
}

// Проверяем язык страницы
const lang = $("html").attr("lang");

if (lang) {
    console.log("✓ Язык страницы указан: " + lang);
} else {
    issues.push("Не указан язык страницы (lang)");
}

// Проверяем поля формы
const formFields = $("input, textarea, select");

let fieldsWithoutLabel = 0;

formFields.each((index, field) => {
    const id = $(field).attr("id");
    const ariaLabel = $(field).attr("aria-label");
    const ariaLabelledby = $(field).attr("aria-labelledby");

    let hasLabel = false;

    if (id && $(`label[for="${id}"]`).length > 0) {
        hasLabel = true;
    }

    if (
        !hasLabel &&
        !ariaLabel &&
        !ariaLabelledby
    ) {
        fieldsWithoutLabel++;
    }
});

if (fieldsWithoutLabel === 0) {
    console.log("✓ У всех полей формы есть подписи");
} else {
    issues.push(
        "Полей формы без доступной подписи: " + fieldsWithoutLabel
    );
}

// Проверяем использование ARIA-атрибутов
const ariaElements = $("[aria-label], [aria-labelledby], [aria-describedby], [role]");

console.log("Элементов с ARIA-атрибутами: " + ariaElements.length);

if (ariaElements.length > 0) {
    console.log("✓ ARIA-атрибуты используются");
} else {
    issues.push("На странице не используются ARIA-атрибуты");
}

// Проверяем иерархию заголовков
const headings = $("h1, h2, h3, h4, h5, h6");

let headingProblems = 0;
let previousLevel = 0;

headings.each((index, heading) => {
    const currentLevel = Number(heading.tagName.substring(1));

    if (
        previousLevel !== 0 &&
        currentLevel > previousLevel + 1
    ) {
        headingProblems++;
    }

    previousLevel = currentLevel;
});

if (headingProblems === 0) {
    console.log("✓ Нарушений порядка заголовков не найдено");
} else {
    issues.push(
        "Нарушений иерархии заголовков: " + headingProblems
    );
}
// Проверяем контрастность основных цветов

function getLuminance(hex) {
    const cleanHex = hex.replace("#", "");

    const rgb = [
        parseInt(cleanHex.substring(0, 2), 16),
        parseInt(cleanHex.substring(2, 4), 16),
        parseInt(cleanHex.substring(4, 6), 16)
    ].map(value => {
        value = value / 255;
        return value <= 0.03928
            ? value / 12.92
            : Math.pow((value + 0.055) / 1.055, 2.4);
    });

    return 0.2126 * rgb[0] +
           0.7152 * rgb[1] +
           0.0722 * rgb[2];
}

const textColor = css.match(/--ink:\s*(#[0-9a-fA-F]{6})/);
const backgroundColor = css.match(/--cream:\s*(#[0-9a-fA-F]{6})/);

if (textColor && backgroundColor) {
    const l1 = getLuminance(textColor[1]);
    const l2 = getLuminance(backgroundColor[1]);

    const contrast = (Math.max(l1, l2) + 0.05) /
                     (Math.min(l1, l2) + 0.05);

    console.log("\n--- КОНТРАСТНОСТЬ ---");
    console.log("Контраст текста и фона: " + contrast.toFixed(2) + ":1");

    if (contrast >= 4.5) {
        console.log("✓ Контраст соответствует уровню WCAG AA");
    } else {
        issues.push("Недостаточный контраст текста и фона: " +
                    contrast.toFixed(2) + ":1");
    }
} else {
    issues.push("Не удалось определить основные цвета текста и фона");
}
// Проверяем производительность сайта

const cssFiles = $('link[rel="stylesheet"]');
const jsFiles = $("script[src]");
const imageFiles = $("img[src]");

console.log("\n--- ПРОИЗВОДИТЕЛЬНОСТЬ ---");

console.log("CSS-файлов: " + cssFiles.length);
console.log("JavaScript-файлов: " + jsFiles.length);
console.log("Изображений: " + imageFiles.length);
// Считаем примерное количество запросов
const totalRequests = 1 + cssFiles.length +
    jsFiles.length + imageFiles.length;

console.log("Примерное количество запросов: " + totalRequests);
// Проверяем размеры локальных файлов
let totalSize = 0;
let missingFiles = 0;

const checkedFiles = new Set();

function checkFile(url) {
    if (!projectPath) return;
    // Пропускаем пустые и внешние адреса
    if (!url || /^(https?:)?\/\//i.test(url) ||
        /^(data:|mailto:|tel:|#|javascript:)/i.test(url)) {
        return;
    }

    try {
        // Убираем параметры и якоря из адреса
        let fileUrl = decodeURIComponent(url.split("?")[0].split("#")[0]);

        // Определяем путь к файлу
        let filePath = path.resolve(
            projectPath,
            fileUrl.replace(/^[/\\]+/, "")
        );

        // Не проверяем один файл несколько раз
        if (checkedFiles.has(filePath)) {
            return;
        }

        checkedFiles.add(filePath);

        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            const size = fs.statSync(filePath).size;
            totalSize += size;
        } else {
            missingFiles++;
            issues.push("Не найден файл: " + url);
        }
    } catch (error) {
        missingFiles++;
        issues.push("Не удалось проверить файл: " + url);
    }
}

// Проверяем CSS-файлы
cssFiles.each((index, element) => {
    checkFile($(element).attr("href"));
});

// Проверяем JavaScript-файлы
jsFiles.each((index, element) => {
    checkFile($(element).attr("src"));
});

// Проверяем изображения
imageFiles.each((index, element) => {
    checkFile($(element).attr("src"));
});

// Выводим результаты
console.log("Размер проверенных файлов: " +
    (totalSize / 1024).toFixed(2) + " КБ");

if (missingFiles === 0) {
    console.log("✓ Все локальные ресурсы найдены");
} else {
    console.log("Не найдено ресурсов: " + missingFiles);
}
// Формируем итоговый отчёт

console.log("\n================================");
console.log("       ОТЧЁТ АУДИТА САЙТА");
console.log("================================");

if (issues.length === 0) {
    console.log("\nПроблем не обнаружено!");
} else {
    console.log("\nНайденные проблемы:");

    issues.forEach((issue, index) => {
        console.log((index + 1) + ". " + issue);
    });
}

console.log("\nВсего найдено проблем: " + issues.length);
console.log("================================");

// Сохраняем отчёт в текстовый файл

const reportLines = [
    "ОТЧЁТ АУДИТА САЙТА",
    "Дата проверки: " + new Date().toLocaleString("ru-RU"),
    "Проверяемая папка: " + path.resolve(sitePath),
    "",
    "Название страницы: " + (title || "Не найдено"),
    "Всего изображений: " + images.length,
    "Всего ссылок: " + links.length,
    "Размер ресурсов: " + (totalSize / 1024).toFixed(2) + " КБ",
    "",
    "НАЙДЕННЫЕ ПРОБЛЕМЫ:"
];

if (issues.length === 0) {
    reportLines.push("Проблем не обнаружено!");
} else {
    issues.forEach((issue, index) => {
        reportLines.push((index + 1) + ". " + issue);
    });
}

reportLines.push("");
reportLines.push("Всего проблем: " + issues.length);

const reportPath = path.join(__dirname, "audit-report.txt");

fs.writeFileSync(
    reportPath,
    reportLines.join("\n"),
    "utf8"
);

console.log("\nОтчёт сохранён в файл audit-report.txt");
}

loadSite();