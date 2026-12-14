// ============================================================
// GENSHIN BUILD PLANNER
// INVENTORY SYSTEM
// MongoDB + localStorage mirror
// ============================================================

const INVENTORY_STORAGE_KEY =
    "genshinBuildPlannerInventory";

const INVENTORY_API_URL =
    "http://localhost:3000/api/inventory";

let inventoryMaterials = [];

let lastInventorySignature = "";

let inventoryStorage = {};


// ============================================================
// STORAGE
// ============================================================

function getInventoryStorage() {

    return inventoryStorage;

}

function notifyInventoryChanged() {

    window.dispatchEvent(
        new CustomEvent(
            "inventoryChanged"
        )
    );

}


function saveInventoryStorage(data) {

    inventoryStorage = {
        ...data
    };

    // Keep localStorage as a mirror.
    // Resin currently reads the inventory from here.

    try {

        localStorage.setItem(
            INVENTORY_STORAGE_KEY,
            JSON.stringify(
                inventoryStorage
            )
        );

    }

    catch (error) {

        console.error(
            "Unable to update localStorage mirror:",
            error
        );

    }

    // Save to MongoDB.

    saveInventoryToMongo(
        inventoryStorage
    );

    notifyInventoryChanged();

}


// ============================================================
// LOAD INVENTORY FROM LOCAL STORAGE
// ============================================================

function loadInventoryFromLocalStorage() {

    try {

        const saved =
            localStorage.getItem(
                INVENTORY_STORAGE_KEY
            );

        if (!saved) {

            inventoryStorage = {};

            return;

        }

        const parsed =
            JSON.parse(saved);

        if (
            parsed &&
            typeof parsed === "object" &&
            !Array.isArray(parsed)
        ) {

            inventoryStorage =
                parsed;

        }

        else {

            inventoryStorage = {};

        }

    }

    catch (error) {

        console.error(
            "Inventory localStorage error:",
            error
        );

        inventoryStorage = {};

    }

}


// ============================================================
// LOAD INVENTORY FROM MONGODB
// ============================================================

async function loadInventoryFromMongo() {

    try {

        const response =
            await fetch(
                INVENTORY_API_URL
            );

        if (!response.ok) {

            throw new Error(
                `HTTP ${response.status}`
            );

        }

        const data =
            await response.json();

        if (
            !data.success ||
            !data.inventory
        ) {

            console.warn(
                "MongoDB returned no inventory."
            );

            return;

        }

        inventoryStorage =
            data.inventory || {};


        // Update localStorage mirror.

        localStorage.setItem(
            INVENTORY_STORAGE_KEY,
            JSON.stringify(
                inventoryStorage
            )
        );


        lastInventorySignature = "";


        refreshInventory();
        notifyInventoryChanged();


        // Tell Resin to recalculate
        // on its next check.

        console.log(
            "Inventory loaded from MongoDB."
        );

    }

    catch (error) {

        console.warn(
            "MongoDB inventory unavailable. Using local inventory.",
            error
        );

    }

}


// ============================================================
// SAVE INVENTORY TO MONGODB
// ============================================================

async function saveInventoryToMongo(
    data
) {

    try {

        const response =
            await fetch(
                INVENTORY_API_URL,
                {

                    method: "PUT",

                    headers: {

                        "Content-Type":
                            "application/json"

                    },

                    body:
                        JSON.stringify({

                            materials:
                                data

                        })

                }
            );


        if (!response.ok) {

            throw new Error(
                `HTTP ${response.status}`
            );

        }


        const result =
            await response.json();


        if (!result.success) {

            throw new Error(
                result.message ||
                "Unable to save inventory."
            );

        }


        console.log(
            "Inventory saved to MongoDB."
        );

    }

    catch (error) {

        console.warn(
            "MongoDB save failed. Local inventory is still preserved.",
            error
        );

    }

}


// ============================================================
// HELPERS
// ============================================================

function inventoryKey(name) {

    return String(name)
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

}


function formatNumber(number) {

    return Number(number)
        .toLocaleString("en-IN");

}


function escapeHTML(value) {

    return String(value)

        .replace(
            /&/g,
            "&amp;"
        )

        .replace(
            /</g,
            "&lt;"
        )

        .replace(
            />/g,
            "&gt;"
        )

        .replace(
            /"/g,
            "&quot;"
        )

        .replace(
            /'/g,
            "&#039;"
        );

}


// ============================================================
// OWNED MATERIALS
// ============================================================

function getOwned(name) {

    const value =
        Number(
            inventoryStorage[
                inventoryKey(name)
            ]
        );


    if (
        !Number.isFinite(value) ||
        value < 0
    ) {

        return 0;

    }


    return Math.floor(
        value
    );

}


// ============================================================
// SAVE ONE MATERIAL
// ============================================================

function saveOwned(
    name,
    value
) {

    const key =
        inventoryKey(name);


    const amount =
        Math.max(
            0,
            Math.floor(
                Number(value) || 0
            )
        );


    inventoryStorage[key] =
        amount;


    // Save local mirror immediately.

    try {

        localStorage.setItem(
            INVENTORY_STORAGE_KEY,
            JSON.stringify(
                inventoryStorage
            )
        );

    }

    catch (error) {

        console.error(
            "Unable to save local inventory:",
            error
        );

    }


    // Save complete inventory to MongoDB.

    saveInventoryToMongo(
        inventoryStorage
    );

    notifyInventoryChanged();

}


// ============================================================
// STYLES
// ============================================================

function addInventoryStyles() {

    if (
        document.getElementById(
            "inventoryStyles"
        )
    ) {

        return;

    }


    const style =
        document.createElement(
            "style"
        );


    style.id =
        "inventoryStyles";


    style.textContent = `

        .inventory-panel {

            margin-top: 20px;

            padding: 24px;

            background: #10121a;

            border: 1px solid #292d38;

            border-radius: 7px;

        }


        .inventory-panel-header {

            display: flex;

            justify-content: space-between;

            align-items: flex-end;

            gap: 20px;

            padding-bottom: 18px;

            margin-bottom: 22px;

            border-bottom:
                1px solid #292d38;

        }


        .inventory-panel-label {

            margin: 0 0 6px;

            color: #d6b36a;

            font-size: 11px;

            font-weight: 700;

            letter-spacing: 2px;

        }


        .inventory-panel-title {

            margin: 0;

            color: #ffffff;

            font-size: 22px;

        }


        .inventory-panel-info {

            color: #777b87;

            font-size: 12px;

        }


        .inventory-summary {

            display: grid;

            grid-template-columns:
                repeat(3, 1fr);

            gap: 12px;

            margin-bottom: 22px;

        }


        .inventory-summary-card {

            padding: 15px;

            background: #181b25;

            border: 1px solid #292d38;

            border-radius: 6px;

        }


        .inventory-summary-label {

            color: #777b87;

            font-size: 10px;

            letter-spacing: 1px;

            text-transform: uppercase;

        }


        .inventory-summary-value {

            margin-top: 5px;

            color: #d6b36a;

            font-size: 20px;

            font-weight: 700;

        }


        .inventory-controls {

            display: flex;

            justify-content: space-between;

            align-items: center;

            gap: 15px;

            margin-bottom: 18px;

        }


        .inventory-control-actions {

            display: inline-flex;

            align-items: center;

            gap: 10px;

            flex-wrap: wrap;

            flex-shrink: 0;

        }


        .inventory-export-button {

            height: 42px;

            padding: 0 16px;

            background: #d6b36a;

            border: 1px solid #b89a60;

            border-radius: 6px;

            color: #171a24;

            font-weight: 600;

            cursor: pointer;

        }


        .inventory-export-status {

            margin: 0 0 14px;

            padding: 10px 14px;

            border-radius: 6px;

            background: rgba(214, 179, 106, 0.14);

            border: 1px solid rgba(214, 179, 106, 0.45);

            color: #f3e4c3;

            font-size: 13px;

        }


        .inventory-search {

            width: 100%;

            max-width: 450px;

            height: 42px;

            padding: 0 14px;

            background: #151821;

            border: 1px solid #303440;

            border-radius: 6px;

            color: #ffffff;

            outline: none;

        }


        .inventory-search:focus {

            border-color: #d6b36a;

        }


        .inventory-reset-button {

            height: 42px;

            padding: 0 16px;

            background: transparent;

            border: 1px solid #303440;

            border-radius: 6px;

            color: #999da8;

            cursor: pointer;

        }


        .inventory-reset-button:hover {

            color: #d6b36a;

            border-color: #d6b36a;

        }


        .inventory-table-wrapper {

            width: 100%;

            overflow-x: auto;

        }


        .inventory-table {

            width: 100%;

            min-width: 650px;

            border-collapse: collapse;

        }


        .inventory-table th {

            padding: 12px;

            text-align: left;

            color: #777b87;

            font-size: 10px;

            letter-spacing: 1.5px;

            border-bottom:
                1px solid #292d38;

        }


        .inventory-table td {

            padding: 12px;

            border-bottom:
                1px solid #222631;

        }


        .inventory-material {

            display: flex;

            align-items: center;

            gap: 12px;

        }


        .inventory-material-icon {

            width: 44px;

            height: 44px;

            min-width: 44px;

            display: flex;

            align-items: center;

            justify-content: center;

            background: #0f1118;

            border-radius: 6px;

            overflow: hidden;

        }


        .inventory-material-icon img {

            width: 44px;

            height: 44px;

            object-fit: contain;

        }


        .inventory-material-name {

            color: #e0e0e0;

            font-size: 13px;

        }


        .inventory-required {

            color: #e0e0e0;

            font-weight: 600;

        }


        .inventory-owned-input {

            width: 130px;

            height: 40px;

            box-sizing: border-box;

            padding: 0 12px;

            background: #0d0f15;

            border: 1px solid #444955;

            border-radius: 5px;

            color: #ffffff;

            font-size: 14px;

            outline: none;

            cursor: text;

            pointer-events: auto;

            user-select: text;

        }


        .inventory-owned-input:focus {

            border-color: #d6b36a;

            box-shadow:
                0 0 0 1px #d6b36a;

        }


        .inventory-remaining {

            font-weight: 700;

        }


        .inventory-remaining.needed {

            color: #d6b36a;

        }


        .inventory-remaining.complete {

            color: #78c091;

        }


        .inventory-empty {

            padding: 45px 20px;

            text-align: center;

            background: #181b25;

            border: 1px dashed #303440;

            border-radius: 6px;

            color: #777b87;

        }


        .inventory-empty h3 {

            margin: 8px 0;

            color: #dddddd;

        }


        .inventory-empty p {

            font-size: 12px;

        }


        @media (max-width: 700px) {

            .inventory-summary {

                grid-template-columns: 1fr;

            }


            .inventory-panel-header {

                align-items: flex-start;

                flex-direction: column;

            }


            .inventory-controls {

                flex-direction: column;

                align-items: stretch;

            }


            .inventory-search {

                max-width: none;

            }

        }

    `;


    document.head.appendChild(
        style
    );

}


// ============================================================
// CREATE INVENTORY PANEL
// ============================================================

function createInventoryPanel() {

    const existing =
        document.getElementById(
            "inventoryPanel"
        );


    if (existing) {

        return existing;

    }


    const placeholder =
        document.querySelector(
            ".inventory-placeholder"
        );


    if (!placeholder) {

        console.error(
            "Inventory placeholder not found."
        );

        return null;

    }


    const panel =
        document.createElement(
            "div"
        );


    panel.id =
        "inventoryPanel";


    panel.className =
        "inventory-panel";


    panel.innerHTML = `

        <div
            class="inventory-panel-header"
        >

            <div>

                <p
                    class="inventory-panel-label"
                >
                    MATERIAL MANAGEMENT
                </p>

                <h3
                    class="inventory-panel-title"
                >
                    Your Inventory
                </h3>

            </div>

            <div
                id="inventoryPanelInfo"
                class="inventory-panel-info"
            >
                MongoDB inventory
            </div>

        </div>


        <div
            class="inventory-summary"
        >

            <div
                class="inventory-summary-card"
            >

                <div
                    class="inventory-summary-label"
                >
                    Materials
                </div>

                <div
                    id="inventoryMaterialCount"
                    class="inventory-summary-value"
                >
                    0
                </div>

            </div>


            <div
                class="inventory-summary-card"
            >

                <div
                    class="inventory-summary-label"
                >
                    Fully Owned
                </div>

                <div
                    id="inventoryCompleteCount"
                    class="inventory-summary-value"
                >
                    0
                </div>

            </div>


            <div
                class="inventory-summary-card"
            >

                <div
                    class="inventory-summary-label"
                >
                    Still Needed
                </div>

                <div
                    id="inventoryNeededCount"
                    class="inventory-summary-value"
                >
                    0
                </div>

            </div>

        </div>


        <div
            class="inventory-controls"
        >

            <input
                id="inventorySearch"
                class="inventory-search"
                type="text"
                placeholder="Search material..."
            >


            <div
                class="inventory-control-actions"
            >

                <button
                    id="inventoryExportPdfButton"
                    class="inventory-export-button"
                    type="button"
                >
                    Export Inventory PDF
                </button>


                <button
                    id="inventoryResetButton"
                    class="inventory-reset-button"
                    type="button"
                >
                    Reset Inventory
                </button>

            </div>

        </div>


        <div
            id="inventoryExportStatus"
            class="inventory-export-status"
            role="status"
            aria-live="polite"
            hidden
        ></div>


        <div
            id="inventoryContent"
        >

            <div
                class="inventory-empty"
            >

                <div>
                    🎒
                </div>

                <h3>
                    No materials yet
                </h3>

                <p>
                    Calculate a character build first.
                </p>

            </div>

        </div>

    `;


    placeholder.replaceWith(
        panel
    );


    return panel;

}


// ============================================================
// GET ASCENSION MATERIALS
// ============================================================

function getAscensionMaterials() {

    const cards =
        document.querySelectorAll(
            "#ascensionTotalGrid .ascension-material-card"
        );


    const materials = [];


    cards.forEach(
        card => {

            const name =
                card.querySelector(
                    ".ascension-material-name"
                );


            const count =
                card.querySelector(
                    ".ascension-material-count"
                );


            const image =
                card.querySelector(
                    ".ascension-material-icon"
                );


            if (
                !name ||
                !count
            ) {

                return;

            }


            const materialName =
                name.textContent.trim();


            const required =
                Number(
                    count.textContent
                        .replace(
                            /[^0-9]/g,
                            ""
                        )
                );


            if (
                !materialName ||
                !Number.isFinite(required)
            ) {

                return;

            }


            materials.push({

                name:
                    materialName,

                required,

                image:
                    image?.src || ""

            });

        }
    );


    return materials;

}


// ============================================================
// GET TALENT MATERIALS
// ============================================================

function getTalentMaterials() {

    const cards =
        document.querySelectorAll(
            "#talentTotalGrid .talent-material-card"
        );


    const materials = [];


    cards.forEach(
        card => {

            const name =
                card.querySelector(
                    ".talent-material-name"
                );


            const count =
                card.querySelector(
                    ".talent-material-count"
                );


            const image =
                card.querySelector(
                    ".talent-material-icon"
                );


            if (
                !name ||
                !count
            ) {

                return;

            }


            const materialName =
                name.textContent.trim();


            const required =
                Number(
                    count.textContent
                        .replace(
                            /[^0-9]/g,
                            ""
                        )
                );


            if (
                !materialName ||
                !Number.isFinite(required)
            ) {

                return;

            }


            materials.push({

                name:
                    materialName,

                required,

                image:
                    image?.src || ""

            });

        }
    );


    return materials;

}


// ============================================================
// BUILD INVENTORY LIST
// ============================================================

function buildInventoryList() {

    const materials = [

        ...getAscensionMaterials(),

        ...getTalentMaterials()

    ];


    const map =
        new Map();


    materials.forEach(
        material => {

            const key =
                inventoryKey(
                    material.name
                );


            if (
                map.has(key)
            ) {

                const existing =
                    map.get(key);


                existing.required +=
                    material.required;


                if (
                    !existing.image &&
                    material.image
                ) {

                    existing.image =
                        material.image;

                }

            }

            else {

                map.set(
                    key,
                    {

                        name:
                            material.name,

                        required:
                            material.required,

                        image:
                            material.image || ""

                    }
                );

            }

        }
    );


    return Array.from(
        map.values()
    );

}


// ============================================================
// SIGNATURE
// ============================================================

function getInventorySignature(
    materials
) {

    return materials

        .map(
            material =>
                `${material.name}:${material.required}`
        )

        .sort()

        .join("|");

}


// ============================================================
// REFRESH INVENTORY
// ============================================================

function refreshInventory() {

    const materials =
        buildInventoryList();


    const signature =
        getInventorySignature(
            materials
        );


    if (
        signature ===
        lastInventorySignature
    ) {

        updateSummary();

        return;

    }


    lastInventorySignature =
        signature;


    inventoryMaterials =
        materials;


    renderInventory();

}


// ============================================================
// RENDER INVENTORY
// ============================================================

function renderInventory() {

    const content =
        document.getElementById(
            "inventoryContent"
        );


    if (!content) {

        return;

    }


    if (
        inventoryMaterials.length === 0
    ) {

        content.innerHTML = `

            <div
                class="inventory-empty"
            >

                <div>
                    🎒
                </div>

                <h3>
                    No materials yet
                </h3>

                <p>
                    Calculate a character build first.
                </p>

            </div>

        `;


        updateSummary();

        return;

    }


    let html = `

        <div
            class="inventory-table-wrapper"
        >

            <table
                class="inventory-table"
            >

                <thead>

                    <tr>

                        <th>
                            MATERIAL
                        </th>

                        <th>
                            REQUIRED
                        </th>

                        <th>
                            OWNED
                        </th>

                        <th>
                            REMAINING
                        </th>

                    </tr>

                </thead>

                <tbody>

    `;


    inventoryMaterials.forEach(
        material => {

            const owned =
                getOwned(
                    material.name
                );


            const remaining =
                Math.max(
                    material.required -
                    owned,
                    0
                );


            html += `

                <tr
                    data-material="${escapeHTML(
                        inventoryKey(
                            material.name
                        )
                    )}"
                >

                    <td>

                        <div
                            class="inventory-material"
                        >

                            <div
                                class="inventory-material-icon"
                            >

                                ${
                                    material.image

                                    ? `

                                        <img
                                            src="${escapeHTML(
                                                material.image
                                            )}"
                                            alt="${escapeHTML(
                                                material.name
                                            )}"
                                            loading="lazy"
                                        >

                                      `

                                    : "◆"
                                }

                            </div>


                            <div
                                class="inventory-material-name"
                            >

                                ${escapeHTML(
                                    material.name
                                )}

                            </div>

                        </div>

                    </td>


                    <td>

                        <span
                            class="inventory-required"
                        >

                            ×${formatNumber(
                                material.required
                            )}

                        </span>

                    </td>


                    <td>

                        <input
                            type="text"
                            inputmode="numeric"
                            autocomplete="off"
                            class="inventory-owned-input"
                            value="${owned}"
                            data-material="${escapeHTML(
                                material.name
                            )}"
                        >

                    </td>


                    <td>

                        <span
                            class="inventory-remaining ${
                                remaining === 0
                                    ? "complete"
                                    : "needed"
                            }"
                        >

                            ${
                                remaining === 0

                                    ? "✓ Complete"

                                    : `×${formatNumber(
                                        remaining
                                    )}`

                            }

                        </span>

                    </td>

                </tr>

            `;

        }
    );


    html += `

                </tbody>

            </table>

        </div>

    `;


    content.innerHTML =
        html;


    attachInventoryInputs();

    updateSummary();

    applyInventorySearch();

}


// ============================================================
// INPUT EVENTS
// ============================================================

function attachInventoryInputs() {

    const inputs =
        document.querySelectorAll(
            ".inventory-owned-input"
        );


    inputs.forEach(
        input => {

            input.addEventListener(
                "blur",
                function () {

                    let value =
                        this.value.replace(
                            /[^0-9]/g,
                            ""
                        );


                    if (
                        value === ""
                    ) {

                        value = "0";

                    }


                    value =
                        parseInt(
                            value,
                            10
                        ) || 0;


                    this.value =
                        value;


                    saveOwned(
                        this.dataset.material,
                        value
                    );


                    updateInventoryRow(
                        this
                    );


                    updateSummary();

                }
            );


            input.addEventListener(
                "keydown",
                function (event) {

                    if (
                        event.key ===
                        "Enter"
                    ) {

                        event.preventDefault();

                        this.blur();

                    }

                }
            );

        }
    );

}


// ============================================================
// UPDATE ROW
// ============================================================

function updateInventoryRow(
    input
) {

    const row =
        input.closest(
            "tr"
        );


    if (!row) {

        return;

    }


    const name =
        input.dataset.material;


    const material =
        inventoryMaterials.find(
            item =>
                inventoryKey(
                    item.name
                ) ===
                inventoryKey(
                    name
                )
        );


    if (!material) {

        return;

    }


    const owned =
        parseInt(
            input.value,
            10
        ) || 0;


    const remaining =
        Math.max(
            material.required -
            owned,
            0
        );


    const element =
        row.querySelector(
            ".inventory-remaining"
        );


    if (!element) {

        return;

    }


    if (
        remaining === 0
    ) {

        element.textContent =
            "✓ Complete";


        element.className =
            "inventory-remaining complete";

    }

    else {

        element.textContent =
            `×${formatNumber(
                remaining
            )}`;


        element.className =
            "inventory-remaining needed";

    }

}


// ============================================================
// SUMMARY
// ============================================================

function updateSummary() {

    const total =
        document.getElementById(
            "inventoryMaterialCount"
        );


    const complete =
        document.getElementById(
            "inventoryCompleteCount"
        );


    const needed =
        document.getElementById(
            "inventoryNeededCount"
        );


    let completeCount = 0;

    let neededCount = 0;


    inventoryMaterials.forEach(
        material => {

            const owned =
                getOwned(
                    material.name
                );


            if (
                owned >=
                material.required
            ) {

                completeCount++;

            }

            else {

                neededCount++;

            }

        }
    );


    if (total) {

        total.textContent =
            inventoryMaterials.length;

    }


    if (complete) {

        complete.textContent =
            completeCount;

    }


    if (needed) {

        needed.textContent =
            neededCount;

    }

}


// ============================================================
// SEARCH
// ============================================================

function applyInventorySearch() {

    const search =
        document.getElementById(
            "inventorySearch"
        );


    if (!search) {

        return;

    }


    const query =
        search.value
            .trim()
            .toLowerCase();


    const rows =
        document.querySelectorAll(
            ".inventory-table tbody tr"
        );


    rows.forEach(
        row => {

            const material =
                row.dataset.material ||
                "";


            row.style.display =
                !query ||
                material.includes(
                    query
                )

                    ? ""

                    : "none";

        }
    );

}


// ============================================================
// RESET INVENTORY
// ============================================================

async function resetInventory() {

    if (
        !confirm(
            "Reset all inventory amounts?"
        )
    ) {

        return;

    }


    try {

        const response =
            await fetch(
                INVENTORY_API_URL,
                {
                    method: "DELETE"
                }
            );


        if (!response.ok) {

            throw new Error(
                `HTTP ${response.status}`
            );

        }


        console.log(
            "MongoDB inventory reset."
        );

    }

    catch (error) {

        console.warn(
            "MongoDB reset failed:",
            error
        );

    }


    // Clear local mirror too.

    inventoryStorage = {};

    localStorage.removeItem(
        INVENTORY_STORAGE_KEY
    );


    lastInventorySignature =
        "";


    refreshInventory();
    notifyInventoryChanged();

}


// ============================================================
// CONTROLS
// ============================================================

function setupInventoryControls() {

    const search =
        document.getElementById(
            "inventorySearch"
        );


    if (search) {

        search.addEventListener(
            "input",
            applyInventorySearch
        );

    }


    const reset =
        document.getElementById(
            "inventoryResetButton"
        );


    if (reset) {

        reset.addEventListener(
            "click",
            resetInventory
        );

    }


    const exportPdfButton =
        document.getElementById(
            "inventoryExportPdfButton"
        );


    if (exportPdfButton) {

        exportPdfButton.addEventListener(
            "click",
            exportInventoryPdf
        );

    }

}


// ============================================================
// EXPORT INVENTORY AS PDF
// ============================================================

const EXPORT_CATEGORY_ORDER = [
    "Mora",
    "Character Ascension",
    "Boss Materials",
    "Talent Upgrades",
    "Local Specialties",
    "Enemy Drops",
    "Other Materials"
];

const EXPORT_LOCAL_SPECIALTIES = [
    "Amakumo Fruit", "Beryl Conch", "Brilliant Chrysanthemum", "Calla Lily",
    "Cecilia", "Clearwater Jade", "Cor Lapis", "Crystal Marrow",
    "Dandelion Seed", "Dendrobium", "Dracolite", "Etherwing Moth",
    "Fairy Wormwood", "Flockingweed", "Fluorescent Fungus", "Frostlamp Flower",
    "Glaze Lily", "Glowing Hornshroom", "Henna Berry", "Jueyun Chili",
    "Kalpalata Lotus", "Kristallfold", "Lakelight Lily", "Lumidouce Bell",
    "Lumitoile", "Moonfall Silver", "Mourning Flower", "Naku Weed",
    "Nilotpala Lotus", "Noctilucous Jade", "Onikabuto", "Padisarah",
    "Philanemo Mushroom", "Pine Amber", "Portable Bearing", "Qingxin",
    "Quenepa Berry", "Rainbow Rose", "Redcrest", "Romaritime Flower",
    "Rukkhashava Mushrooms", "Sakura Bloom", "Sand Grease Pupa", "Sango Pearl",
    "Saurian Claw Succulent", "Scarab", "Sea Ganoderma", "Silk Flower",
    "Skysplit Gembloom", "Small Lamp Grass", "Sprayfeather Gill",
    "Spring of the First Dewdrop", "Starconch", "Subdetection Unit",
    "Trishiraite", "Valberry", "Violetgrass", "Windwheel Aster",
    "Winter Icelea", "Withering Purpurbloom", "Wolfhook"
];

const EXPORT_KNOWN_BOSS_NAMES = [
    "Damaged Flint",
    "Shattered Stability Anchor",
    "Severed Tail of the Sky-Roamer",
    "Shard of a Foul Legacy"
];

const EXPORT_ENEMY_DROP_REGEXES = [
    /slime condensate|slime secretions|slime concentrate/i,
    /damaged mask|stained mask|ominous mask/i,
    /divining scroll|sealed scroll|forbidden curse scroll/i,
    /firm arrowhead|sharp arrowhead|weathered arrowhead/i,
    /heavy horn|black bronze horn|black crystal horn/i,
    /dead ley line/i,
    /chaos device|chaos circuit|chaos core|chaos gear|chaos axis|chaos oculus|chaos storage|chaos module|chaos bolt/i,
    /mist grass/i,
    /sacrificial knife/i,
    /recruit's insignia|sergeant's insignia|lieutenant's insignia/i,
    /treasure hoarder insignia|silver raven insignia|golden raven insignia/i,
    /whopperflower nectar|shimmering nectar|energy nectar/i,
    /fragile bone shard|sturdy bone shard|fossilized bone shard/i,
    /handguard$/i,
    /spectral husk|spectral heart|spectral nucleus/i,
    /dismal prism|crystal prism|polarizing prism/i,
    /concealed claw|concealed unguis|concealed talon/i,
    /gloomy statuette|dark statuette|deathly statuette/i,
    /fungal spores|luminescent pollen|crystalline cyst dust/i,
    /inactivated fungal nucleus|dormant fungal nucleus|robust fungal nucleus/i,
    /faded red satin|trimmed red silk|rich red brocade/i,
    /desiccated shell|sturdy shell|marked shell/i,
    /dropped flower|treasured flower|wanderer's blooming flower/i,
    /meshing gear|mechanical spur gear|artificed dynamic gear/i,
    /transoceanic pearl|transoceanic chunk|xenochromatic crystal/i,
    /rift core|foreign synapse|alien life core/i,
    /old operative's pocket watch|operative's standard pocket watch|operative's constancy/i,
    /feathery fin|lunar fin|chasmlight fin/i,
    /ruined hilt|splintered hilt|still-smoldering hilt/i,
    /juvenile fang|seasoned fang|tyrant's fang/i,
    /sentry's wooden whistle|warrior's metal whistle|saurian-crowned warrior's golden whistle/i,
    /axis of the secret source|sheath of the secret source|heart of the secret source/i,
    /shard of a shattered will|locus of a clear will|sigil of a striding will/i,
    /refractive bud|bewildering broadleaf|illusory leafcoil/i,
    /cold-cracked shellshard|warm back-shell|blazing prism-shell/i,
    /mistshroud manifestation|mistshroud plate|mistshroud helmet/i,
    /chimeric core|symbiotic chimeric nucleus|prime chimeric nexus/i,
    /ethereal glimmershard|ethereal crystal|ethereal crystalscale stone/i,
    /tattered warrant|immaculate warrant|frost-etched warrant/i,
    /broken drive shaft|reinforced drive shaft|precision drive shaft/i
];

function classifyMaterialId(id, name) {
    const numId = Number(id);
    const lowerName = String(name || "").toLowerCase();

    if (numId === 202 || lowerName === "mora") {
        return "Mora";
    }
    if (numId >= 101000 && numId < 102000) {
        return "Local Specialties";
    }
    if (numId >= 112000 && numId < 113000) {
        return "Enemy Drops";
    }
    if (numId >= 113000 && numId < 114000) {
        return "Boss Materials";
    }
    if (numId >= 104300 && numId < 104400) {
        return "Talent Upgrades";
    }
    if (numId >= 104100 && numId < 104200) {
        return "Character Ascension";
    }
    return null;
}

function buildExportMetadataLookup() {
    const lookup = new Map();

    function registerEntry(name, category) {
        const cleanName = String(name || "").trim();
        if (!cleanName) {
            return;
        }
        const key = inventoryKey(cleanName);
        const existing = lookup.get(key);
        if (!existing) {
            lookup.set(key, { name: cleanName, category: category || null });
        } else if (!existing.category && category) {
            existing.category = category;
        }
    }

    inventoryMaterials.forEach(mat => {
        if (mat?.name) {
            registerEntry(mat.name, null);
        }
    });

    if (
        typeof window.GenshinMaterialsRequirements?.getSummary === "function"
    ) {
        try {
            const summary = window.GenshinMaterialsRequirements.getSummary();
            if (Array.isArray(summary?.materials)) {
                summary.materials.forEach(mat => {
                    const cat = Array.isArray(mat.categories)
                        ? mat.categories[0]
                        : null;
                    registerEntry(mat.name, cat);
                });
            }
        } catch {
            // Ignore summary read errors during export metadata lookup
        }
    }

    if (typeof MANUAL_ASCENSION_DATA !== "undefined" && MANUAL_ASCENSION_DATA) {
        Object.values(MANUAL_ASCENSION_DATA).forEach(entry => {
            Object.values(entry?.costs || {}).forEach(list => {
                if (Array.isArray(list)) {
                    list.forEach(item => {
                        registerEntry(
                            item?.name,
                            classifyMaterialId(item?.id, item?.name)
                        );
                    });
                }
            });
        });
    }

    if (typeof MANUAL_TALENT_DATA !== "undefined" && MANUAL_TALENT_DATA) {
        Object.values(MANUAL_TALENT_DATA).forEach(entry => {
            Object.values(entry?.costs || {}).forEach(list => {
                if (Array.isArray(list)) {
                    list.forEach(item => {
                        registerEntry(
                            item?.name,
                            classifyMaterialId(item?.id, item?.name)
                        );
                    });
                }
            });
        });
    }

    if (typeof CHARACTER_BOSS_MATERIALS !== "undefined" && Array.isArray(CHARACTER_BOSS_MATERIALS)) {
        CHARACTER_BOSS_MATERIALS.forEach(name => {
            registerEntry(name, "Boss Materials");
        });
    }

    if (typeof WEEKLY_BOSS_MATERIALS !== "undefined" && Array.isArray(WEEKLY_BOSS_MATERIALS)) {
        WEEKLY_BOSS_MATERIALS.forEach(name => {
            registerEntry(name, "Boss Materials");
        });
    }

    EXPORT_KNOWN_BOSS_NAMES.forEach(name => {
        registerEntry(name, "Boss Materials");
    });

    EXPORT_LOCAL_SPECIALTIES.forEach(name => {
        registerEntry(name, "Local Specialties");
    });

    registerEntry("Mora", "Mora");
    registerEntry("Crown of Insight", "Talent Upgrades");

    return lookup;
}

function formatFallbackMaterialName(key) {
    const smallWords = new Set([
        "of", "the", "to", "a", "an", "and", "in", "for", "with", "that", "from", "on"
    ]);
    return String(key || "")
        .split(" ")
        .filter(Boolean)
        .map((word, idx) => {
            const lower = word.toLowerCase();
            if (idx > 0 && smallWords.has(lower)) {
                return lower;
            }
            return lower.charAt(0).toUpperCase() + lower.slice(1);
        })
        .join(" ");
}

function classifyExportMaterialCategory(key, displayName, metaCategory) {
    if (metaCategory && EXPORT_CATEGORY_ORDER.includes(metaCategory)) {
        return metaCategory;
    }

    const lower = String(key || displayName || "").toLowerCase();

    if (lower === "mora") {
        return "Mora";
    }

    if (
        /^(teachings of |guide to |philosophies of )/i.test(lower) ||
        lower === "crown of insight"
    ) {
        return "Talent Upgrades";
    }

    if (
        /(agnidus agate|varunada lazurite|vajrada amethyst|vayuda turquoise|shivada jade|prithiva topaz|nagadus emerald|brilliant diamond)\s+(sliver|fragment|chunk|gemstone)$/i.test(
            lower
        )
    ) {
        return "Character Ascension";
    }

    if (
        EXPORT_ENEMY_DROP_REGEXES.some(regex => regex.test(lower))
    ) {
        return "Enemy Drops";
    }

    return "Other Materials";
}

function getExportInventorySnapshot() {
    const stored = getInventoryStorage();
    const lookup = buildExportMetadataLookup();
    const items = [];

    if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
        return items;
    }

    Object.entries(stored).forEach(([rawKey, rawValue]) => {
        const key = inventoryKey(rawKey);
        if (!key) {
            return;
        }

        const numeric = Number(rawValue);
        if (!Number.isFinite(numeric) || numeric < 0) {
            return;
        }

        const quantity = Math.floor(numeric);
        const meta = lookup.get(key);
        const name = meta?.name || formatFallbackMaterialName(key);
        const category = classifyExportMaterialCategory(key, name, meta?.category);

        items.push({
            key,
            name,
            category,
            quantity
        });
    });

    items.sort((a, b) => {
        const catDiff =
            EXPORT_CATEGORY_ORDER.indexOf(a.category) -
            EXPORT_CATEGORY_ORDER.indexOf(b.category);
        if (catDiff !== 0) {
            return catDiff;
        }
        return a.name.localeCompare(b.name);
    });

    return items;
}

function formatExportDateFilePart(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function formatExportTimestamp(date) {
    const datePart = formatExportDateFilePart(date);
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");
    return `${datePart} ${hours}:${minutes}:${seconds}`;
}

function setExportStatusMessage(message, isError = false) {
    const statusEl = document.getElementById("inventoryExportStatus");
    if (!statusEl) {
        return;
    }

    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", Boolean(isError));
    statusEl.hidden = !message;
}

function exportInventoryPdf() {
    const jsPDFConstructor = window.jspdf?.jsPDF;

    if (typeof jsPDFConstructor !== "function") {
        setExportStatusMessage(
            "Unable to generate PDF: PDF library is not loaded.",
            true
        );
        return;
    }

    try {
        const now = new Date();
        const items = getExportInventorySnapshot();
        const uniqueMaterials = items.length;
        const totalOwnedQuantity = items.reduce(
            (sum, item) => sum + item.quantity,
            0
        );

        const grouped = new Map();
        EXPORT_CATEGORY_ORDER.forEach(cat => grouped.set(cat, []));
        items.forEach(item => {
            if (!grouped.has(item.category)) {
                grouped.set(item.category, []);
            }
            grouped.get(item.category).push(item);
        });

        const doc = new jsPDFConstructor({
            orientation: "portrait",
            unit: "mm",
            format: "a4"
        });

        if (typeof doc.autoTable !== "function") {
            setExportStatusMessage(
                "Unable to generate PDF: PDF table plugin is not loaded.",
                true
            );
            return;
        }

        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const marginX = 14;
        const contentWidth = pageWidth - marginX * 2;
        const headerColor = [39, 52, 66];
        const goldColor = [184, 154, 96];
        const mutedColor = [110, 122, 136];
        const borderColor = [214, 220, 228];

        // Page 1 Header & Inventory Summary
        doc.setFont("helvetica", "bold");
        doc.setFontSize(17);
        doc.setTextColor(...headerColor);
        doc.text("Genshin Build Planner \u2013 Inventory Report", marginX, 20);

        doc.setDrawColor(...goldColor);
        doc.setLineWidth(0.7);
        doc.line(marginX, 23.5, pageWidth - marginX, 23.5);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(...mutedColor);
        doc.text(`Exported: ${formatExportTimestamp(now)}`, marginX, 29.5);

        // Summary KPI Strip
        const summaryTop = 34;
        const summaryHeight = 16;
        const boxGap = 4;
        const boxWidth = (contentWidth - boxGap * 2) / 3;
        const activeCategories = Array.from(grouped.values()).filter(
            list => list.length > 0
        ).length;

        const summaryCards = [
            {
                label: "UNIQUE MATERIALS",
                value: formatNumber(uniqueMaterials)
            },
            {
                label: "TOTAL OWNED QUANTITY",
                value: formatNumber(totalOwnedQuantity)
            },
            {
                label: "CATEGORIES",
                value: formatNumber(activeCategories)
            }
        ];

        summaryCards.forEach((card, index) => {
            const x = marginX + index * (boxWidth + boxGap);
            doc.setFillColor(248, 249, 251);
            doc.setDrawColor(...borderColor);
            doc.setLineWidth(0.35);
            doc.roundedRect(x, summaryTop, boxWidth, summaryHeight, 2, 2, "FD");

            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.5);
            doc.setTextColor(...goldColor);
            doc.text(card.label, x + 4, summaryTop + 5.5);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.setTextColor(...headerColor);
            doc.text(card.value, x + 4, summaryTop + 12.5);
        });

        let cursorY = summaryTop + summaryHeight + 9;

        if (items.length === 0) {
            doc.setFillColor(248, 249, 251);
            doc.setDrawColor(...goldColor);
            doc.setLineWidth(0.4);
            doc.roundedRect(marginX, cursorY, contentWidth, 28, 2.5, 2.5, "FD");

            doc.setFont("helvetica", "bold");
            doc.setFontSize(11.5);
            doc.setTextColor(...headerColor);
            doc.text("Your inventory is currently empty.", marginX + 6, cursorY + 10.5);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9.5);
            doc.setTextColor(...mutedColor);
            doc.text(
                "No materials are saved in your inventory yet. Record owned quantities in the Inventory section and export again.",
                marginX + 6,
                cursorY + 18,
                { maxWidth: contentWidth - 12 }
            );
        } else {
            EXPORT_CATEGORY_ORDER.forEach(category => {
                const categoryItems = grouped.get(category) || [];
                if (!categoryItems.length) {
                    return;
                }

                // Prevent orphan category heading near the bottom of a page
                if (cursorY > pageHeight - 40) {
                    doc.addPage();
                    cursorY = 20;
                }

                const categoryTotalQty = categoryItems.reduce(
                    (sum, item) => sum + item.quantity,
                    0
                );

                doc.setFont("helvetica", "bold");
                doc.setFontSize(11);
                doc.setTextColor(...headerColor);
                doc.text(category, marginX, cursorY);

                doc.setFont("helvetica", "normal");
                doc.setFontSize(8.5);
                doc.setTextColor(...mutedColor);
                doc.text(
                    `${categoryItems.length} item${categoryItems.length === 1 ? "" : "s"}  |  Total: ${formatNumber(categoryTotalQty)}`,
                    pageWidth - marginX,
                    cursorY,
                    { align: "right" }
                );

                cursorY += 2.5;

                doc.autoTable({
                    startY: cursorY,
                    margin: {
                        left: marginX,
                        right: marginX,
                        top: 20,
                        bottom: 18
                    },
                    head: [[
                        "Material Name",
                        "Category",
                        "Owned Quantity",
                        "Notes"
                    ]],
                    body: categoryItems.map(item => [
                        item.name,
                        item.category,
                        formatNumber(item.quantity),
                        ""
                    ]),
                    theme: "grid",
                    showHead: "everyPage",
                    rowPageBreak: "avoid",
                    styles: {
                        font: "helvetica",
                        fontSize: 9,
                        cellPadding: { top: 2.6, right: 3.2, bottom: 2.6, left: 3.2 },
                        textColor: headerColor,
                        lineColor: borderColor,
                        lineWidth: 0.25,
                        valign: "middle"
                    },
                    headStyles: {
                        fillColor: headerColor,
                        textColor: [255, 255, 255],
                        fontStyle: "bold",
                        fontSize: 8.5,
                        lineColor: headerColor
                    },
                    alternateRowStyles: {
                        fillColor: [248, 250, 252]
                    },
                    columnStyles: {
                        0: { cellWidth: 64, halign: "left" },
                        1: { cellWidth: 42, halign: "left" },
                        2: { cellWidth: 32, halign: "right", fontStyle: "bold" },
                        3: { cellWidth: contentWidth - 138, halign: "left" }
                    },
                    didParseCell: data => {
                        if (data.section === "head" && data.column.index === 2) {
                            data.cell.styles.halign = "right";
                        }
                    }
                });

                cursorY = (doc.lastAutoTable?.finalY || cursorY) + 8;
            });
        }

        // Running header on continuation pages and Page X of Y footer on every page
        const totalPages = doc.getNumberOfPages();
        for (let page = 1; page <= totalPages; page += 1) {
            doc.setPage(page);

            if (page > 1) {
                doc.setFont("helvetica", "bold");
                doc.setFontSize(9);
                doc.setTextColor(...headerColor);
                doc.text("Genshin Build Planner \u2013 Inventory Report", marginX, 13);

                doc.setFont("helvetica", "normal");
                doc.setFontSize(8.5);
                doc.setTextColor(...mutedColor);
                doc.text(formatExportTimestamp(now), pageWidth - marginX, 13, {
                    align: "right"
                });

                doc.setDrawColor(...goldColor);
                doc.setLineWidth(0.35);
                doc.line(marginX, 15.5, pageWidth - marginX, 15.5);
            }

            doc.setDrawColor(...borderColor);
            doc.setLineWidth(0.25);
            doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(...mutedColor);
            doc.text("Genshin Build Planner Inventory Snapshot", marginX, pageHeight - 8.5);
            doc.text(`Page ${page} of ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, {
                align: "right"
            });
        }

        const filename = `Genshin_Inventory_${formatExportDateFilePart(now)}.pdf`;
        doc.save(filename);

        if (items.length === 0) {
            setExportStatusMessage(
                `Inventory is currently empty. Exported empty-state PDF (${filename}).`
            );
        } else {
            setExportStatusMessage(
                `Exported ${formatNumber(uniqueMaterials)} materials (${formatNumber(totalOwnedQuantity)} total owned) to ${filename}.`
            );
        }
    } catch (error) {
        console.error("Failed to export inventory PDF:", error);
        setExportStatusMessage(
            "Unable to generate the inventory PDF. Please try again.",
            true
        );
    }
}


// ============================================================
// CHECK FOR NEW CALCULATIONS
// ============================================================

function checkForMaterialChanges() {

    refreshInventory();

}


// ============================================================
// INITIALIZE
// ============================================================

function initializeInventory() {

    addInventoryStyles();

    createInventoryPanel();

    setupInventoryControls();


    /*
        First load the local mirror.

        This means the inventory can appear
        immediately without waiting for MongoDB.
    */

    loadInventoryFromLocalStorage();

    refreshInventory();


    /*
        Then load the authoritative inventory
        from MongoDB.
    */

    loadInventoryFromMongo();


    /*
        Check once per second.

        This catches new Ascension/Talent
        calculations without using MutationObserver.

        This also keeps Resin synchronized.
    */

    setInterval(
        checkForMaterialChanges,
        1000
    );

}


// ============================================================
// START
// ============================================================

if (
    document.readyState ===
    "loading"
) {

    document.addEventListener(
        "DOMContentLoaded",
        initializeInventory
    );

}

else {

    initializeInventory();

}