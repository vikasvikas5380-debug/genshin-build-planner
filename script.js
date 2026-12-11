/* =========================================
   GENSHIN BUILD PLANNER
========================================= */


/* =========================================
   LOCAL CHARACTER DATABASE
========================================= */

/*
   characters[] comes from characters.js.

   IMPORTANT:
   There is NO character-data API anymore.
   The local database controls:
   - Name
   - Element
   - Weapon
   - Rarity

   The API is used ONLY for character images.
*/

const IMAGE_API =
  "https://genshin.jmp.blue/characters";


/*
   Add image URL to every local character.
*/

/* =========================================
   MANUAL IMAGE OVERRIDES
========================================= */

const manualImages = {

  chasca:
    "https://genshin.jmp.blue/characters/chasca/card",

  citlali:
    "https://genshin.jmp.blue/characters/citlali/card",

  columbina:
    "https://genshin.jmp.blue/characters/columbina/card",

  durin:
    "https://genshin.jmp.blue/characters/durin/card",

  escoffier:
    "https://genshin.jmp.blue/characters/escoffier/card",

  flins:
    "https://genshin.jmp.blue/characters/flins/card",

  ineffa:
    "https://genshin.jmp.blue/characters/ineffa/card",

  "kaedehara-kazuha":
    "https://genshin.jmp.blue/characters/kazuha/card",

  "kamisato-ayaka":
    "https://genshin.jmp.blue/characters/ayaka/card",

  "kamisato-ayato":
    "https://genshin.jmp.blue/characters/ayato/card",

  lauma:
    "https://genshin.jmp.blue/characters/lauma/card",

  linnea:
    "https://genshin.jmp.blue/characters/linnea/card",

  lohen:
    "https://genshin.jmp.blue/characters/lohen/card",

  mavuika:
    "https://genshin.jmp.blue/characters/mavuika/card",

  nefer:
    "https://genshin.jmp.blue/characters/nefer/card",

  nicole:
    "https://genshin.jmp.blue/characters/nicole/card",

  odette:
    "https://genshin.jmp.blue/characters/odette/card",

  "raiden-shogun":
    "https://genshin.jmp.blue/characters/raiden-shogun/card",

  sandrone:
    "https://genshin.jmp.blue/characters/sandrone/card",

  "sangonomiya-kokomi":
    "https://genshin.jmp.blue/characters/kokomi/card",

  skirk:
    "https://genshin.jmp.blue/characters/skirk/card",

  traveler:
    "https://genshin.jmp.blue/characters/traveler/card",

  varesa:
    "https://genshin.jmp.blue/characters/varesa/card",

  varka:
    "https://genshin.jmp.blue/characters/varka/card",

  vesna:
    "https://genshin.jmp.blue/characters/vesna/card",

  vodyanitsa:
    "https://genshin.jmp.blue/characters/vodyanitsa/card",

  xilonen:
    "https://genshin.jmp.blue/characters/xilonen/card",

  zibai:
    "https://genshin.jmp.blue/characters/zibai/card",

  "yumemizuki-mizuki":
    "https://genshin.jmp.blue/characters/mizuki/card"

};


/* =========================================
   APPLY IMAGE URLS
========================================= */

characters.forEach(character => {

  character.image =
    manualImages[character.id] ||
    `${IMAGE_API}/${character.id}/card`;

});


/* =========================================
   MAIN DATA
========================================= */

let selectedCharacterData = null;

let activeElement = "All";

let activeRarity = "All";

let activeWeapon = "All";

let activeCollection = "All";

const CHARACTER_OWNERSHIP_STORAGE_KEY =
  "genshinBuildPlannerCharacterOwnership";

let characterOwnership = loadCharacterOwnership();


/* =========================================
   DOM
========================================= */

const characterGrid =
  document.getElementById("characterGrid");

const searchInput =
  document.getElementById("searchInput");

const filterButtons =
  document.querySelectorAll(".filter-button");

const rarityFilterButtons =
  document.querySelectorAll(
    ".rarity-filter-button"
  );

const weaponFilterButtons =
  document.querySelectorAll(
    ".weapon-filter-button"
  );

const collectionFilterButtons =
  document.querySelectorAll(
    ".collection-filter-button"
  );


const selectedCharacter =
  document.getElementById(
    "selectedCharacter"
  );

const selectedCharacterIcon =
  document.getElementById(
    "selectedCharacterIcon"
  );

const selectedCharacterName =
  document.getElementById(
    "selectedCharacterName"
  );

const selectedCharacterDetails =
  document.getElementById(
    "selectedCharacterDetails"
  );

const openCalculatorButton =
  document.getElementById(
    "openCalculatorButton"
  );


const calculatorEmpty =
  document.getElementById(
    "calculatorEmpty"
  );

const calculatorContent =
  document.getElementById(
    "calculatorContent"
  );

const buildCharacterIcon =
  document.getElementById(
    "buildCharacterIcon"
  );

const buildCharacterName =
  document.getElementById(
    "buildCharacterName"
  );

const buildCharacterDetails =
  document.getElementById(
    "buildCharacterDetails"
  );

const resetButton =
  document.getElementById(
    "resetButton"
  );

const calculateMaterialsButton =
  document.getElementById(
    "calculateMaterialsButton"
  );

const validationMessage =
  document.getElementById(
    "validationMessage"
  );


/* =========================================
   RANGE ELEMENTS
========================================= */


/* Character */

const levelFrom =
  document.getElementById(
    "levelFrom"
  );

const levelTo =
  document.getElementById(
    "levelTo"
  );

const levelFromValue =
  document.getElementById(
    "levelFromValue"
  );

const levelToValue =
  document.getElementById(
    "levelToValue"
  );


/* Normal Attack */

const normalAttackFrom =
  document.getElementById(
    "normalAttackFrom"
  );

const normalAttackTo =
  document.getElementById(
    "normalAttackTo"
  );

const normalAttackFromValue =
  document.getElementById(
    "normalAttackFromValue"
  );

const normalAttackToValue =
  document.getElementById(
    "normalAttackToValue"
  );


/* Skill */

const skillFrom =
  document.getElementById(
    "skillFrom"
  );

const skillTo =
  document.getElementById(
    "skillTo"
  );

const skillFromValue =
  document.getElementById(
    "skillFromValue"
  );

const skillToValue =
  document.getElementById(
    "skillToValue"
  );


/* Burst */

const burstFrom =
  document.getElementById(
    "burstFrom"
  );

const burstTo =
  document.getElementById(
    "burstTo"
  );

const burstFromValue =
  document.getElementById(
    "burstFromValue"
  );

const burstToValue =
  document.getElementById(
    "burstToValue"
  );


/* Summary */

const summaryLevel =
  document.getElementById(
    "summaryLevel"
  );

const summaryNormal =
  document.getElementById(
    "summaryNormal"
  );

const summarySkill =
  document.getElementById(
    "summarySkill"
  );

const summaryBurst =
  document.getElementById(
    "summaryBurst"
  );


/* =========================================
   NORMALIZE ELEMENT
========================================= */

function normalizeElement(element) {

  if (!element) {
    return "Unknown";
  }


  const value =
    String(element)
      .trim()
      .toLowerCase();


  const elementMap = {

    pyro: "Pyro",
    fire: "Pyro",

    hydro: "Hydro",
    water: "Hydro",

    electro: "Electro",
    electric: "Electro",

    dendro: "Dendro",
    grass: "Dendro",

    cryo: "Cryo",
    ice: "Cryo",

    anemo: "Anemo",
    wind: "Anemo",

    geo: "Geo",
    rock: "Geo"

  };


  return (
    elementMap[value] ||
    element
  );

}


/* =========================================
   NORMALIZE RARITY
========================================= */

function normalizeRarity(rarity) {

  const value =
    Number(rarity);


  if (
    value >= 5 &&
    value < 100
  ) {

    return 5;

  }


  if (
    value >= 4 &&
    value < 100
  ) {

    return 4;

  }


  if (value === 104) {

    return 4;

  }


  if (value === 105) {

    return 5;

  }


  return 4;

}


/* =========================================
   SLUGIFY
========================================= */

function slugify(name) {

  return String(name)
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

}


/* =========================================
   CHARACTER OWNERSHIP
========================================= */

function isValidCharacterId(id) {

  return characters.some(
    character => character.id === id
  );

}


function normalizeOwnershipRecord(record) {

  if (
    !record ||
    typeof record !== "object"
  ) {

    return null;

  }

  const level =
    Number(record.level);

  const constellation =
    Number(record.constellation);

  return {
    owned: true,
    level:
      Number.isInteger(level) &&
      level >= 1 &&
      level <= 90
        ? level
        : 1,
    constellation:
      Number.isInteger(constellation) &&
      constellation >= 0 &&
      constellation <= 6
        ? constellation
        : 0
  };

}


function loadCharacterOwnership() {

  try {

    const saved =
      localStorage.getItem(
        CHARACTER_OWNERSHIP_STORAGE_KEY
      );

    if (!saved) {

      return {};

    }

    const parsed =
      JSON.parse(saved);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {

      return {};

    }

    const normalized = {};

    Object.entries(parsed).forEach(
      ([id, record]) => {

        if (!isValidCharacterId(id)) {

          return;

        }

        const normalizedRecord =
          normalizeOwnershipRecord(record);

        if (normalizedRecord) {

          normalized[id] =
            normalizedRecord;

        }

      }
    );

    return normalized;

  }

  catch (error) {

    console.error(
      "Unable to read character ownership:",
      error
    );

    return {};

  }

}


function saveCharacterOwnership() {

  try {

    localStorage.setItem(
      CHARACTER_OWNERSHIP_STORAGE_KEY,
      JSON.stringify(characterOwnership)
    );

  }

  catch (error) {

    console.error(
      "Unable to save character ownership:",
      error
    );

  }

}


function isCharacterOwned(character) {

  return Boolean(
    characterOwnership[character.id]?.owned
  );

}


function notifyOwnershipChanged() {

  window.dispatchEvent(
    new CustomEvent(
      "characterOwnershipChanged"
    )
  );

}


function setCharacterOwnership(
  character,
  owned
) {

  if (owned) {

    characterOwnership[character.id] =
      characterOwnership[character.id] ||
      {
        owned: true,
        level: 1,
        constellation: 0
      };

    characterOwnership[character.id].owned =
      true;

  }

  else {

    delete characterOwnership[character.id];

  }

  saveCharacterOwnership();
  displayCharacters();
  notifyOwnershipChanged();

}


function updateOwnershipField(
  character,
  field,
  value,
  input
) {

  if (!isCharacterOwned(character)) {

    return;

  }

  const numericValue =
    Number(value);

  const bounds =
    field === "level"
      ? { min: 1, max: 90 }
      : { min: 0, max: 6 };

  if (
    !Number.isInteger(numericValue) ||
    numericValue < bounds.min ||
    numericValue > bounds.max
  ) {

    input.value =
      characterOwnership[character.id][field];

    return;

  }

  characterOwnership[character.id][field] =
    numericValue;

  saveCharacterOwnership();
  notifyOwnershipChanged();

}


/* =========================================
   DISPLAY CHARACTERS
========================================= */

function displayCharacters() {

  const searchTerm =
    searchInput.value
      .toLowerCase()
      .trim();


  const filteredCharacters =
    characters.filter(
      character => {

        /*
          SEARCH
        */

        const matchesSearch =
          character.name
            .toLowerCase()
            .includes(searchTerm);


        /*
          ELEMENT
        */

        const matchesElement =
          activeElement === "All" ||
          normalizeElement(
            character.element
          ) === activeElement;


        /*
          RARITY
        */

        const matchesRarity =
          activeRarity === "All" ||
          Number(character.rarity) ===
            Number(activeRarity);

        /*
          WEAPON
        */

        const matchesWeapon =
          activeWeapon === "All" ||
          character.weapon === activeWeapon;

        /*
          COLLECTION
        */

        const owned =
          isCharacterOwned(character);

        const matchesCollection =
          activeCollection === "All" ||
          (
            activeCollection === "Owned" &&
            owned
          ) ||
          (
            activeCollection === "Not Owned" &&
            !owned
          );


        return (
          matchesSearch &&
          matchesElement &&
          matchesRarity &&
          matchesWeapon &&
          matchesCollection
        );

      }
    );


  characterGrid.innerHTML = "";


  /*
    NO RESULTS
  */

  if (
    filteredCharacters.length === 0
  ) {

    characterGrid.innerHTML = `

      <div class="empty-state">

        <div class="empty-icon">
          🔍
        </div>

        <h3>
          No characters found
        </h3>

        <p>
          Try another search,
          element, rarity, weapon or collection filter.
        </p>

      </div>

    `;

    return;

  }


  /*
    CREATE CHARACTER CARDS
  */

  filteredCharacters.forEach(
    character => {

      const card =
        document.createElement(
          "div"
        );


      card.className =
        "character-card";

      card.dataset.element = String(
        character.element || ""
      ).toLowerCase();

      card.dataset.rarity = String(
        character.rarity || ""
      );

      const owned =
        isCharacterOwned(character);

      if (owned) {

        card.classList.add(
          "owned"
        );

      }


      /*
        SELECTED STATE
      */

      if (
        selectedCharacterData &&
        selectedCharacterData.id ===
          character.id
      ) {

        card.classList.add(
          "selected"
        );

      }


      card.innerHTML = `

        <div class="character-image-container">

          <img
            src="${character.image}"
            alt="${character.name}"
            class="character-image"
            loading="lazy"
          >

        </div>

        <h3>
          ${character.name}
        </h3>

        <p>
          ${character.element}
          •
          ${character.weapon}
        </p>

        <p class="character-rarity">
          ${"★".repeat(character.rarity)}
        </p>

        <div
          class="character-ownership"
          data-character-id="${character.id}"
        >

          <button
            type="button"
            class="ownership-toggle ${owned ? "is-owned" : ""}"
            data-ownership-action="toggle"
            aria-pressed="${owned}"
          >
            ${owned ? "✓ Owned" : "＋ Mark Owned"}
          </button>

          <div
            class="ownership-details ${owned ? "is-visible" : ""}"
          >

            <label>
              <span>Level</span>
              <input
                type="number"
                min="1"
                max="90"
                value="${owned ? characterOwnership[character.id].level : 1}"
                data-ownership-field="level"
                aria-label="${character.name} level"
              >
            </label>

            <label>
              <span>Constellation</span>
              <select
                data-ownership-field="constellation"
                aria-label="${character.name} constellation"
              >
                ${[0, 1, 2, 3, 4, 5, 6].map(
                  constellation => `
                    <option
                      value="${constellation}"
                      ${owned && characterOwnership[character.id].constellation === constellation ? "selected" : ""}
                    >
                      C${constellation}
                    </option>
                  `
                ).join("")}
              </select>
            </label>

          </div>

        </div>

      `;


      /*
        IMAGE FALLBACK
      */

      const image =
        card.querySelector(
          ".character-image"
        );


      image.addEventListener(
        "error",
        () => {

          const container =
            card.querySelector(
              ".character-image-container"
            );


          container.innerHTML = `

            <div class="character-icon">
              ${character.name.charAt(0)}
            </div>

          `;

        }
      );


      /*
        SELECT CHARACTER
      */

      card.addEventListener(
        "click",
        event => {

          if (
            event.target.closest(
              ".character-ownership"
            )
          ) {

            return;

          }

          selectCharacter(
            character
          );

        }
      );


      characterGrid.appendChild(
        card
      );

      const ownershipControls =
        card.querySelector(
          ".character-ownership"
        );

      ownershipControls.addEventListener(
        "click",
        event => {

          const toggle =
            event.target.closest(
              "[data-ownership-action='toggle']"
            );

          if (!toggle) {

            return;

          }

          setCharacterOwnership(
            character,
            !isCharacterOwned(character)
          );

        }
      );

      ownershipControls.addEventListener(
        "change",
        event => {

          const input =
            event.target.closest(
              "[data-ownership-field]"
            );

          if (!input) {

            return;

          }

          updateOwnershipField(
            character,
            input.dataset.ownershipField,
            input.value,
            input
          );

        }
      );

    }
  );

}


/* =========================================
   SELECT CHARACTER
========================================= */

function selectCharacter(
  character
) {

  selectedCharacterData =
    character;


  /*
    Selected character panel
  */

  selectedCharacterIcon.innerHTML = `

    <img
      src="${character.image}"
      alt="${character.name}"
    >

  `;


  selectedCharacterName.textContent =
    character.name;


  selectedCharacterDetails.textContent =
    `${character.element} • ${character.weapon} • ${"★".repeat(character.rarity)}`;


  /*
    Calculator character
  */

  buildCharacterIcon.innerHTML = `

    <img
      src="${character.image}"
      alt="${character.name}"
    >

  `;


  buildCharacterName.textContent =
    character.name;


  buildCharacterDetails.textContent =
    `${character.element} • ${character.weapon}`;

  if (typeof updateBuildTalentIcons === "function") {
    updateBuildTalentIcons(character);
  }


  /*
    Show selected character
  */

  selectedCharacter.classList.add(
    "show"
  );


  /*
    Hide empty calculator
  */

  calculatorEmpty.style.display = "none";


  /*
    Show calculator
  */

  calculatorContent.classList.add(
    "show"
  );


  /*
    Reset build targets
  */

  resetBuildTargets();


  /*
    Refresh cards
  */

  displayCharacters();


  /*
    Scroll to calculator
  */

  document
    .getElementById("calculator")
    .scrollIntoView({
      behavior: "smooth"
    });

}


/* =========================================
   ELEMENT FILTER
========================================= */

filterButtons.forEach(
  button => {

    button.addEventListener(
      "click",
      () => {

        /*
          Remove active from
          all element buttons
        */

        filterButtons.forEach(
          btn => {

            btn.classList.remove(
              "active"
            );

          }
        );


        /*
          Activate clicked button
        */

        button.classList.add(
          "active"
        );


        /*
          Store selected element
        */

        activeElement =
          button.dataset.element;


        /*
          Refresh character cards
        */

        displayCharacters();

      }
    );

  }
);


/* =========================================
   RARITY FILTER
========================================= */

rarityFilterButtons.forEach(
  button => {

    button.addEventListener(
      "click",
      () => {

        /*
          Remove active from
          all rarity buttons
        */

        rarityFilterButtons.forEach(
          btn => {

            btn.classList.remove(
              "active"
            );

          }
        );


        /*
          Activate clicked button
        */

        button.classList.add(
          "active"
        );


        /*
          Store selected rarity
        */

        activeRarity =
          button.dataset.rarity;


        /*
          Refresh character cards
        */

        displayCharacters();

      }
    );

  }
);


/* =========================================
   WEAPON FILTER
========================================= */

weaponFilterButtons.forEach(
  button => {

    button.addEventListener(
      "click",
      () => {

        weaponFilterButtons.forEach(
          btn => {

            btn.classList.remove(
              "active"
            );

          }
        );


        button.classList.add(
          "active"
        );


        activeWeapon =
          button.dataset.weapon;


        displayCharacters();

      }
    );

  }
);


/* =========================================
   COLLECTION FILTER
========================================= */

collectionFilterButtons.forEach(
  button => {

    button.addEventListener(
      "click",
      () => {

        collectionFilterButtons.forEach(
          btn => {

            btn.classList.remove(
              "active"
            );

          }
        );

        button.classList.add(
          "active"
        );

        activeCollection =
          button.dataset.collection;

        displayCharacters();

      }
    );

  }
);


/* =========================================
   SEARCH
========================================= */

searchInput.addEventListener(
  "input",
  displayCharacters
);


/* =========================================
   OPEN CALCULATOR
========================================= */

openCalculatorButton.addEventListener(
  "click",
  () => {

    document
      .getElementById("calculator")
      .scrollIntoView({
        behavior: "smooth"
      });

  }
);


/* =========================================
   RANGE VALIDATION
========================================= */

function keepRangeValid(
  fromInput,
  toInput
) {

  const from =
    Number(fromInput.value);

  const to =
    Number(toInput.value);


  /*
    From cannot be greater
    than To.
  */

  if (from > to) {

    if (
      document.activeElement ===
      fromInput
    ) {

      toInput.value =
        from;

    }

    else {

      fromInput.value =
        to;

    }

  }

}


/* =========================================
   UPDATE RANGE VALUES
========================================= */

function updateSliderValues() {

  /*
    Character level
  */

  keepRangeValid(
    levelFrom,
    levelTo
  );


  levelFromValue.textContent =
    levelFrom.value;

  levelToValue.textContent =
    levelTo.value;


  /*
    Normal Attack
  */

  keepRangeValid(
    normalAttackFrom,
    normalAttackTo
  );


  normalAttackFromValue.textContent =
    normalAttackFrom.value;

  normalAttackToValue.textContent =
    normalAttackTo.value;


  /*
    Skill
  */

  keepRangeValid(
    skillFrom,
    skillTo
  );


  skillFromValue.textContent =
    skillFrom.value;

  skillToValue.textContent =
    skillTo.value;


  /*
    Burst
  */

  keepRangeValid(
    burstFrom,
    burstTo
  );


  burstFromValue.textContent =
    burstFrom.value;

  burstToValue.textContent =
    burstTo.value;


  /*
    Update summary
  */

  updateBuildSummary();
  updateTalentCardActiveStates();

}

function updateTalentCardActiveStates() {
  const pairs = [
    ["talentCardNormal", normalAttackFrom, normalAttackTo],
    ["talentCardSkill", skillFrom, skillTo],
    ["talentCardBurst", burstFrom, burstTo]
  ];

  pairs.forEach(([cardId, fromInput, toInput]) => {
    const card = document.getElementById(cardId);
    if (!card || !fromInput || !toInput) {
      return;
    }

    const isActive = Number(toInput.value) > Number(fromInput.value);
    card.classList.toggle("is-talent-active", isActive);
  });
}


/* =========================================
   BUILD SUMMARY
========================================= */

function updateBuildSummary() {

  summaryLevel.textContent =
    `${levelFrom.value} → ${levelTo.value}`;


  summaryNormal.textContent =
    `${normalAttackFrom.value} → ${normalAttackTo.value}`;


  summarySkill.textContent =
    `${skillFrom.value} → ${skillTo.value}`;


  summaryBurst.textContent =
    `${burstFrom.value} → ${burstTo.value}`;

}


/* =========================================
   RANGE EVENTS
========================================= */

const rangeInputs = [

  levelFrom,
  levelTo,

  normalAttackFrom,
  normalAttackTo,

  skillFrom,
  skillTo,

  burstFrom,
  burstTo

];


rangeInputs.forEach(
  input => {

    input.addEventListener(
      "input",
      updateSliderValues
    );

  }
);


/* =========================================
   RESET BUILD
========================================= */

function resetBuildTargets() {

  /*
    Character level
  */

  levelFrom.value = 1;
  levelTo.value = 90;


  /*
    Normal Attack
  */

  normalAttackFrom.value = 1;
  normalAttackTo.value = 10;


  /*
    Skill
  */

  skillFrom.value = 1;
  skillTo.value = 10;


  /*
    Burst
  */

  burstFrom.value = 1;
  burstTo.value = 10;


  /*
    Hide validation message
  */

  validationMessage.classList.remove(
    "show"
  );


  /*
    Update values
  */

  updateSliderValues();

}


/* =========================================
   RESET BUTTON
========================================= */

resetButton.addEventListener(
  "click",
  resetBuildTargets
);


/* =========================================
   CALCULATE MATERIALS
========================================= */

/*
   The real Calculate Materials button is handled by
   ascension.js. Keeping a second click handler here
   would create competing results.
*/


/* =========================================
   INITIALIZE
========================================= */

/*
   Display the local character database.
*/

displayCharacters();


/*
   Set default build targets.
*/

resetBuildTargets();


/* =========================================
   NAVIGATION ACTIVE STATE & MOBILE MENU
========================================= */

(function initializeNavigationEnhancements() {
  const navToggle = document.getElementById("navToggle");
  const navLinksContainer = document.getElementById("navLinks");

  if (navToggle && navLinksContainer) {
    navToggle.addEventListener("click", () => {
      const isOpen = navLinksContainer.classList.toggle("is-open");
      navToggle.classList.toggle("is-open", isOpen);
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navLinksContainer.addEventListener("click", (event) => {
      const link = event.target.closest("a[href^='#']");
      if (!link) return;
      navLinksContainer.classList.remove("is-open");
      navToggle.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  }

  function updateActiveNavLink() {
    const links = Array.from(
      document.querySelectorAll(".nav-links a[href^='#']")
    );
    if (!links.length) return;

    const scrollPosition = window.scrollY + 140;
    let activeHash = links[0].getAttribute("href");

    links.forEach((link) => {
      const hash = link.getAttribute("href");
      if (!hash || hash.length < 2) return;
      const target = document.getElementById(hash.slice(1));
      if (target && target.offsetTop <= scrollPosition) {
        activeHash = hash;
      }
    });

    links.forEach((link) => {
      link.classList.toggle(
        "is-active",
        link.getAttribute("href") === activeHash
      );
    });
  }

  window.addEventListener("scroll", updateActiveNavLink, { passive: true });
  window.addEventListener("hashchange", updateActiveNavLink);
  window.addEventListener("load", updateActiveNavLink);
  updateActiveNavLink();
})();