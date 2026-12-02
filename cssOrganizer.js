import css from "./parseAndStringify.js"
import {readFileSync} from "fs"
import fsp from "fs/promises"
import path, {join} from "path"

function compareDeclarations(a, b) {
    return (propertyRanks.get(a.property) ?? -1) - (propertyRanks.get(b.property) ?? -1)
}

function sortStyleBlock(styleContent) {
    const parsed = css.parse(styleContent)

    parsed.stylesheet.rules.forEach((rule) => {
        if (rule.declarations?.length > 1) rule.declarations.sort(compareDeclarations)
    })

    return css.stringify(parsed)
}

async function replaceStyleInVueSFC(filePath, vueFileName = "xyz.vue") {
    try {
        // Read the current content of the Vue file
        const htmlContent = await fsp.readFile(filePath, "utf-8")

        const styleTag = /<style.*>/.exec(htmlContent)
        if (!styleTag) return
        const contentStart = styleTag.index + styleTag[0].length
        const styleEnd = htmlContent.indexOf("</style>")

        if (styleEnd !== -1) {
            const styleContent = htmlContent.substring(contentStart, styleEnd)
            const sortedStyleContent = "\n" + sortStyleBlock(styleContent) + "\n"
            if (sortedStyleContent === styleContent) return

            const updatedContent =
                htmlContent.substring(0, contentStart) +
                sortedStyleContent +
                htmlContent.substring(styleEnd)

            await fsp.writeFile(filePath, updatedContent, "utf-8")

            if (config.showLogFiles)
                console.log(
                    "--> File \x1b[33m" + vueFileName + "\x1b[0m has been edited"
                )
        } else {
            // <style> not found
            console.error(
                "\x1b[31mThe content of " + vueFileName + " was not found.\x1b[0m"
            )
        }
    } catch (error) {
        console.error("Error updating the file " + vueFileName, error.message)
    }
}

async function replaceStyleInCssFile(filePath, fileName) {
    const styleContent = await fsp.readFile(filePath, "utf-8")
    const sortedStyleContent = sortStyleBlock(styleContent)
    if (sortedStyleContent === styleContent) return

    await fsp.writeFile(filePath, sortedStyleContent, "utf-8")
    if (config.showLogFiles)
        console.log("--> File \x1b[33m" + fileName + "\x1b[0m has been edited")
}

async function processFilesRecursively(folderPath, extension, processFile, label) {
    try {
        const entries = await fsp.readdir(folderPath, {withFileTypes: true})
        const subfolders = []
        for (const entry of entries) {
            const filePath = join(folderPath, entry.name)
            const type = entry.isSymbolicLink() ? await fsp.stat(filePath) : entry
            if (type.isDirectory()) {
                subfolders.push(filePath)
            } else if (type.isFile() && path.extname(entry.name) === extension) {
                await processFile(filePath, entry.name)
            }
        }

        for (const subfolder of subfolders) {
            await processFilesRecursively(subfolder, extension, processFile, label)
        }

        if (config.showLogFolders) {
            console.log(
                `====> Folder \x1b[33m${folderPath}\x1b[0m has been processed.`
            )
            console.log(
                `- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - `
            )
        }
    } catch (error) {
        console.error(`\x1b[31mError processing ${label} files:\x1b[0m`, error.message)
    }
}

function organizeVuePart(config, projectRoot) {
    console.log("---------------------------------------------------------------")
    console.log("CSSOrganizer - START - Vue Files")

    // Construct the absolute path
    const vueAbsolutePath = join(projectRoot, config.vueFolderPath)

    processFilesRecursively(vueAbsolutePath, ".vue", replaceStyleInVueSFC, "Vue")
        .then(() =>
            console.log("\x1b[32mVue Process completed successfully\x1b[0m")
        )
        .catch((error) =>
            console.error("\x1b[31mError processing Vue:\x1b[0m", error)
        )
        .finally(() => {
            console.log("CSSOrganizer - END - Vue Files")
            console.log(
                "---------------------------------------------------------------"
            )
            if (config.sortCssFiles) {
                organizeCssPart(config, projectRoot)
            }
        })
}

function organizeCssPart(config, projectRoot) {
    console.log("---------------------------------------------------------------")
    console.log("CSSOrganizer - START - CSS Files")

    // Construct the absolute path
    const cssAbsolutePath = join(projectRoot, config.cssFolderPath)

    processFilesRecursively(cssAbsolutePath, ".css", replaceStyleInCssFile, "CSS")
        .then(() =>
            console.log("\x1b[32mCSS Process completed successfully\x1b[0m")
        )
        .catch((error) =>
            console.error("\x1b[31mError processing CSS:\x1b[0m", error)
        )
        .finally(() => {
            console.log("CSSOrganizer - END - CSS Files")
            console.log(
                "---------------------------------------------------------------"
            )
        })
}

function runCssOrganizer(config, projectRoot) {
    console.log("\x1b[33mPath to project root\x1b[0m", projectRoot)

    if (config.sortVueFiles) {
        organizeVuePart(config, projectRoot)
    } else if (config.sortCssFiles) {
        organizeCssPart(config, projectRoot)
    }
}

// Navigate to the root directory of the project
// Support --root <path> or -r <path> as CLI argument
const args = process.argv.slice(2)
const rootArgIndex = args.findIndex((a) => a === "--root" || a === "-r")
const projectRoot =
    rootArgIndex !== -1 && args[rootArgIndex + 1]
        ? path.resolve(args[rootArgIndex + 1])
        : process.cwd()

// Get grouping settings
let grouping = null
try {
    grouping = JSON.parse(readFileSync(projectRoot + "/grouping.cssorg.json"))
} catch {
    try {
        grouping = JSON.parse(readFileSync(new URL("./grouping.json", import.meta.url)))
    } catch {
        console.log(
            "\x1b[47m\x1b[31m# # # # # # # # # # # # # # # # # # # # # # # # # # # # # # #"
        )
        console.error(
            "# Could not load grouping file.                             #"
        )
        console.error(
            "# Please add a valid grouping.cssorg.json                   #"
        )
        console.log("# Add the file to your root folder: ./grouping.cssorg.json  #")
        console.log(
            "# # # # # # # # # # # # # # # # # # # # # # # # # # # # # # #\x1b[0m"
        )
        process.exit(0)
    }
}

// Get config
let config = null
try {
    config = JSON.parse(readFileSync(projectRoot + "/config.cssorg.json"))
} catch {
    try {
        config = JSON.parse(readFileSync(new URL("./config.json", import.meta.url)))
    } catch {
        console.log(
            "\x1b[47m\x1b[31m# # # # # # # # # # # # # # # # # # # # # # # # # # # # # # #"
        )
        console.error("# Could not load config file.                             #")
        console.error("# Please add a valid config.cssorg.json                   #")
        console.log("# Add the file to your root folder: ./config.cssorg.json  #")
        console.log(
            "# # # # # # # # # # # # # # # # # # # # # # # # # # # # # # #\x1b[0m"
        )
        process.exit(0)
    }
}

const propertyRanks = new Map()
for (const [rank, property] of grouping.groups.flatMap((group) => group.properties).entries()) {
    // Match indexOf: the first occurrence of a property defines its rank.
    if (!propertyRanks.has(property)) propertyRanks.set(property, rank)
}

// Init and start
runCssOrganizer(config, projectRoot)
