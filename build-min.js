
const fs = require("node:fs");
const path = require("node:path");

const CleanCSS = require("clean-css");
const { minify: minifyHTML } = require("html-minifier-terser");
const { minify: minifyJS } = require("terser");

// ==========================================
// CONFIGURATION
// ==========================================

const ROOT = __dirname;
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");

const CONFIG = {
    minifyHTML: true,
    minifyCSS: true,
    minifyJS: true,

    cleanDist: true,

    // Keep all original filenames.
    preserveFilenames: true
};

// ==========================================
// LOGGING
// ==========================================

function log(message) {
    console.log(message);
}

function fail(message) {
    throw new Error(message);
}

// ==========================================
// READ SOURCE FILES RECURSIVELY
// ==========================================

function getFiles(directory) {
    const files = [];

    const entries = fs.readdirSync(directory, {
        withFileTypes: true
    });

    for (const entry of entries) {
        const fullPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            files.push(...getFiles(fullPath));
        } else if (entry.isFile()) {
            files.push(fullPath);
        }
    }

    return files;
}

// ==========================================
// HTML MINIFICATION
// ==========================================

async function processHTML(content) {
    if (!CONFIG.minifyHTML) {
        return content;
    }

    return await minifyHTML(content, {
        collapseWhitespace: true,
        conservativeCollapse: true,

        removeComments: true,
        removeRedundantAttributes: true,
        removeEmptyAttributes: true,

        removeOptionalTags: false,
        removeAttributeQuotes: false,

        minifyCSS: false,
        minifyJS: false,

        keepClosingSlash: true
    });
}

// ==========================================
// CSS MINIFICATION
// ==========================================

function processCSS(content) {
    if (!CONFIG.minifyCSS) {
        return content;
    }

    const result = new CleanCSS({
        level: 2,
        sourceMap: false,
        rebase: false
    }).minify(content);

    if (result.errors.length) {
        fail(result.errors.join("\n"));
    }

    if (result.warnings.length) {
        result.warnings.forEach(warning => {
            console.warn("CSS warning:", warning);
        });
    }

    return result.styles;
}

// ==========================================
// JAVASCRIPT MINIFICATION
// ==========================================

async function processJS(content) {
    if (!CONFIG.minifyJS) {
        return content;
    }

    const result = await minifyJS(content, {
        compress: {
            passes: 2,
            drop_debugger: true
        },

        mangle: true,

        format: {
            comments: false,
            beautify: false
        },

        sourceMap: false
    });

    if (!result.code) {
        fail("JavaScript minification produced no output.");
    }

    return result.code;
}

// ==========================================
// PROCESS INDIVIDUAL FILE
// ==========================================

async function processFile(sourceFile) {
    const relativePath = path.relative(SRC, sourceFile);

    const extension = path.extname(sourceFile).toLowerCase();

    const destinationFile = path.join(DIST, relativePath);

    // Create parent directory only when the
    // source itself contains a subdirectory.
    fs.mkdirSync(path.dirname(destinationFile), {
        recursive: true
    });

    // HTML
    if (extension === ".html") {
        const content = fs.readFileSync(sourceFile, "utf8");

        const output = await processHTML(content);

        fs.writeFileSync(destinationFile, output, "utf8");

        log(`HTML  ${relativePath}`);
    }

    // CSS
    else if (extension === ".css") {
        const content = fs.readFileSync(sourceFile, "utf8");

        const output = processCSS(content);

        fs.writeFileSync(destinationFile, output, "utf8");

        log(`CSS   ${relativePath}`);
    }

    // JavaScript
    else if (extension === ".js" || extension === ".mjs") {
        const content = fs.readFileSync(sourceFile, "utf8");

        const output = await processJS(content);

        fs.writeFileSync(destinationFile, output, "utf8");

        log(`JS    ${relativePath}`);
    }

    // All other files: copy without modification.
    // Includes images, audio, fonts, icons, JSON, etc.
    else {
        fs.copyFileSync(sourceFile, destinationFile);

        log(`COPY  ${relativePath}`);
    }
}

// ==========================================
// BUILD
// ==========================================

async function build() {
    console.log("\n==================================");
    console.log("       PRODUCTION BUILD");
    console.log("==================================\n");

    try {
        // Validate source directory.
        if (!fs.existsSync(SRC)) {
            fail("The src directory does not exist.");
        }

        if (!fs.statSync(SRC).isDirectory()) {
            fail("src must be a directory.");
        }

        // Create or clean output directory.
        if (CONFIG.cleanDist) {
            fs.rmSync(DIST, {
                recursive: true,
                force: true
            });
        }

        fs.mkdirSync(DIST, {
            recursive: true
        });

        // Collect source files.
        const files = getFiles(SRC);

        if (files.length === 0) {
            fail("No source files found inside src.");
        }

        console.log(`Source files found: ${files.length}\n`);

        // Process every file.
        for (const file of files) {
            await processFile(file);
        }

        console.log("\n==================================");
        console.log("       BUILD SUCCESSFUL");
        console.log("==================================");

        console.log(`\nOutput: ${DIST}`);
        console.log(`Files processed: ${files.length}\n`);

    } catch (error) {
        console.error("\n==================================");
        console.error("       BUILD FAILED");
        console.error("==================================");

        console.error(error.stack || error.message);

        process.exitCode = 1;
    }
}

// ==========================================
// START
// ==========================================

build();
