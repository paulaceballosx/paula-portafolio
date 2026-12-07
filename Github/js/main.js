/* 01. Cierre del menú móvil después de seleccionar una sección */
(function () {
    "use strict";

    function enableMobileNavigation() {
        var navigation = document.getElementById("siteNavigation");

        if (!navigation || !window.bootstrap) {
            return;
        }

        navigation.querySelectorAll(".site-nav__link").forEach(function (link) {
            link.addEventListener("click", function () {
                if (window.matchMedia("(max-width: 991.98px)").matches) {
                    window.bootstrap.Collapse.getOrCreateInstance(navigation, {
                        toggle: false
                    }).hide();
                }
            });
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", enableMobileNavigation);
    } else {
        enableMobileNavigation();
    }
}());

/* 04. Interacciones independientes de Picks */
(function () {
    "use strict";

    function initializePicks() {
        var previews = document.querySelector("[data-picks-list]");
        if (previews) {
            var cards = Array.prototype.slice.call(previews.querySelectorAll("[data-pick-preview]"));
            cards.sort(function (first, second) {
                var firstDate = first.querySelector("time[datetime]");
                var secondDate = second.querySelector("time[datetime]");
                var firstValue = firstDate ? Date.parse(firstDate.getAttribute("datetime")) : NaN;
                var secondValue = secondDate ? Date.parse(secondDate.getAttribute("datetime")) : NaN;
                var firstTime = Number.isNaN(firstValue) ? 0 : firstValue;
                var secondTime = Number.isNaN(secondValue) ? 0 : secondValue;
                return secondTime - firstTime;
            });
            cards.forEach(function (card) {
                previews.appendChild(card);
            });
        }

        document.querySelectorAll("[data-picks-gallery]").forEach(function (gallery) {
            var dragging = false;
            var startX = 0;
            var startScroll = 0;

            gallery.addEventListener("pointerdown", function (event) {
                if (event.pointerType !== "mouse" || event.button !== 0) {
                    return;
                }
                dragging = true;
                startX = event.clientX;
                startScroll = gallery.scrollLeft;
                gallery.classList.add("is-dragging");
                event.preventDefault();
                gallery.setPointerCapture(event.pointerId);
            });

            gallery.addEventListener("pointermove", function (event) {
                if (dragging) {
                    gallery.scrollLeft = startScroll - (event.clientX - startX);
                }
            });

            function stopDragging(event) {
                if (!dragging) {
                    return;
                }
                dragging = false;
                gallery.classList.remove("is-dragging");
                if (event.pointerId !== undefined && gallery.hasPointerCapture(event.pointerId)) {
                    gallery.releasePointerCapture(event.pointerId);
                }
            }

            gallery.addEventListener("pointerup", stopDragging);
            gallery.addEventListener("pointercancel", stopDragging);
            gallery.addEventListener("keydown", function (event) {
                if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                    event.preventDefault();
                    gallery.scrollBy({
                        left: event.key === "ArrowRight" ? gallery.clientWidth * 0.75 : -gallery.clientWidth * 0.75,
                        behavior: "smooth"
                    });
                }
            });
        });

        var progress = document.querySelector("[data-pick-progress]");
        var article = document.getElementById("pick-article");
        if (progress && article) {
            var progressBar = progress.querySelector(".pick-reading-progress__bar");

            function updateReadingProgress() {
                var articleTop = article.getBoundingClientRect().top + window.scrollY;
                var distance = article.offsetHeight - window.innerHeight;
                var amount = distance <= 0
                    ? (window.scrollY + window.innerHeight >= articleTop + article.offsetHeight ? 100 : 0)
                    : ((window.scrollY - articleTop) / distance) * 100;
                amount = Math.max(0, Math.min(100, amount));
                progressBar.style.width = amount + "%";
                progress.setAttribute("aria-valuenow", String(Math.round(amount)));
            }

            window.addEventListener("scroll", updateReadingProgress, { passive: true });
            window.addEventListener("resize", updateReadingProgress);
            updateReadingProgress();
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializePicks);
    } else {
        initializePicks();
    }
}());

/* 03. Filtros de categorías para el archivo de Projects */
(function () {
    "use strict";

    function normalizeCategoryId(label) {
        return String(label)
            .trim()
            .toLowerCase()
            .replace(/[\s_]+/g, "-")
            .replace(/[^a-z0-9-]/g, "")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");
    }

    function initializeProjectCategoryLabels() {
        var categoryData = window.projectCategoryData || {};
        var canonicalLabels = new Map();

        Object.keys(categoryData).forEach(function (projectId) {
            categoryData[projectId].forEach(function (label) {
                var id = normalizeCategoryId(label);
                if (id && !canonicalLabels.has(id)) {
                    canonicalLabels.set(id, String(label).trim());
                }
            });
        });

        function getProjectCategories(projectId) {
            var uniqueIds = [];
            var seenIds = new Set();
            var labels = categoryData[projectId] || [];

            labels.forEach(function (label) {
                var id = normalizeCategoryId(label);
                if (id && canonicalLabels.has(id) && !seenIds.has(id)) {
                    seenIds.add(id);
                    uniqueIds.push(id);
                }
            });

            return uniqueIds.map(function (id) {
                return {
                    id: id,
                    label: canonicalLabels.get(id)
                };
            });
        }

        function renderCategoryLabels(container, categories) {
            container.textContent = "";
            categories.forEach(function (category) {
                var label = document.createElement("span");
                label.dataset.category = category.id;
                label.textContent = category.label;
                container.appendChild(label);
            });
        }

        document.querySelectorAll(".projects-grid .project-card[data-project-id]").forEach(function (project) {
            var categories = getProjectCategories(project.dataset.projectId);
            var categoryList = project.querySelector("[data-project-category-list]");

            project.dataset.categories = categories.map(function (category) {
                return category.id;
            }).join(" ");

            if (categoryList) {
                renderCategoryLabels(categoryList, categories);
            }
        });

        document.querySelectorAll(".project-detail-categories[data-project-id]").forEach(function (categoryList) {
            renderCategoryLabels(categoryList, getProjectCategories(categoryList.dataset.projectId));
        });

        return canonicalLabels;
    }

    function initializeProjectFilters(canonicalLabels) {
        var filterList = document.querySelector("[data-project-filters]");
        var projectGrid = document.querySelector(".projects-grid");
        var countOutput = document.querySelector("[data-project-count]");

        if (!filterList || !projectGrid || !countOutput) {
            return;
        }

        var projects = Array.prototype.slice.call(projectGrid.querySelectorAll(".project-card[data-project-id]"));
        var usedCategories = new Set();

        projects.forEach(function (project) {
            project.dataset.categories.trim().split(/\s+/).forEach(function (id) {
                if (id) {
                    usedCategories.add(id);
                }
            });
        });

        usedCategories.forEach(function (id) {
            var button = document.createElement("button");
            button.type = "button";
            button.className = "projects-filter";
            button.dataset.filter = id;
            button.setAttribute("aria-pressed", "false");
            button.textContent = canonicalLabels.get(id);
            filterList.appendChild(button);
        });

        var allButton = filterList.querySelector('[data-filter="all"]');
        var buttons = Array.prototype.slice.call(filterList.querySelectorAll(".projects-filter"));

        if (!allButton) {
            return;
        }

        function updateCount(visibleCount) {
            countOutput.textContent = String(visibleCount).padStart(2, "0") + (visibleCount === 1 ? " PROJECT" : " PROJECTS");
        }

        function applyFilter(categoryId) {
            var visibleCount = 0;

            buttons.forEach(function (button) {
                var isActive = button.dataset.filter === categoryId;
                button.classList.toggle("is-active", isActive);
                button.setAttribute("aria-pressed", String(isActive));
            });

            projects.forEach(function (project) {
                var projectCategories = project.dataset.categories.trim().split(/\s+/);
                var matches = categoryId === "all" || projectCategories.indexOf(categoryId) !== -1;

                if (matches) {
                    visibleCount += 1;
                    project.hidden = false;
                    project.classList.add("is-filter-entering");
                    window.requestAnimationFrame(function () {
                        project.classList.remove("is-filter-entering");
                    });
                } else {
                    project.hidden = true;
                    project.classList.remove("is-filter-entering");
                }
            });

            updateCount(visibleCount);
        }

        filterList.addEventListener("click", function (event) {
            var button = event.target.closest(".projects-filter");
            if (button && filterList.contains(button)) {
                applyFilter(button.dataset.filter);
            }
        });

        var requestedCategory = new URLSearchParams(window.location.search).get("category");
        var initialButton = buttons.find(function (button) {
            return button.dataset.filter === requestedCategory;
        });
        applyFilter(initialButton ? initialButton.dataset.filter : allButton.dataset.filter);
    }

    function initializeProjectCategories() {
        var canonicalLabels = initializeProjectCategoryLabels();
        initializeProjectFilters(canonicalLabels);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializeProjectCategories);
    } else {
        initializeProjectCategories();
    }
}());

/* 02. Galería horizontal de páginas individuales de proyecto */
(function () {
    "use strict";

    function initializeProjectGallery() {
        var track = document.querySelector("[data-project-gallery]");

        if (!track) {
            return;
        }

        var gallery = track.closest(".project-gallery");
        var items = Array.prototype.slice.call(track.querySelectorAll(".project-gallery__item"));
        var counter = gallery.querySelector(".project-gallery__counter");
        var previous = gallery.querySelector(".project-gallery__arrow--prev");
        var next = gallery.querySelector(".project-gallery__arrow--next");

        if (!items.length || !counter || !previous || !next) {
            return;
        }

        var isDragging = false;
        var pointerStart = 0;
        var scrollStart = 0;

        function formatIndex(index) {
            return String(index + 1).padStart(2, "0");
        }

        function updateGallery() {
            var nearestIndex = 0;
            var nearestDistance = Infinity;
            var atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;

            if (atEnd) {
                nearestIndex = items.length - 1;
            }

            if (!atEnd) {
                items.forEach(function (item, index) {
                    var distance = Math.abs(item.offsetLeft - track.offsetLeft - track.scrollLeft);
                    if (distance < nearestDistance) {
                        nearestDistance = distance;
                        nearestIndex = index;
                    }
                });
            }

            counter.textContent = formatIndex(nearestIndex) + " / " + String(items.length).padStart(2, "0");
            var firstItemLeft = items[0].offsetLeft - track.offsetLeft;
            previous.disabled = track.scrollLeft <= firstItemLeft + 2;
            next.disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
        }

        function scrollToItem(index) {
            var safeIndex = Math.max(0, Math.min(items.length - 1, index));
            var targetLeft = items[safeIndex].offsetLeft - track.offsetLeft;
            track.scrollTo({
                left: targetLeft,
                behavior: "smooth"
            });
        }

        previous.addEventListener("click", function () {
            var current = Number(counter.textContent.slice(0, 2)) - 1;
            scrollToItem(current - 1);
        });

        next.addEventListener("click", function () {
            var current = Number(counter.textContent.slice(0, 2)) - 1;
            scrollToItem(current + 1);
        });

        track.addEventListener("keydown", function (event) {
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                previous.click();
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                next.click();
            }
        });

        track.addEventListener("pointerdown", function (event) {
            if (event.pointerType !== "mouse") {
                return;
            }

            isDragging = true;
            pointerStart = event.clientX;
            scrollStart = track.scrollLeft;
            track.classList.add("is-dragging");
            track.setPointerCapture(event.pointerId);
        });

        track.addEventListener("pointermove", function (event) {
            if (!isDragging) {
                return;
            }
            track.scrollLeft = scrollStart - (event.clientX - pointerStart);
        });

        function stopDragging(event) {
            if (!isDragging) {
                return;
            }
            isDragging = false;
            track.classList.remove("is-dragging");
            if (event.pointerId !== undefined && track.hasPointerCapture(event.pointerId)) {
                track.releasePointerCapture(event.pointerId);
            }
            updateGallery();
        }

        track.addEventListener("pointerup", stopDragging);
        track.addEventListener("pointercancel", stopDragging);
        track.addEventListener("scroll", updateGallery, { passive: true });
        window.addEventListener("resize", updateGallery);

        updateGallery();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializeProjectGallery);
    } else {
        initializeProjectGallery();
    }
}());

/* 05. Estado honesto del formulario de Ping mientras no haya endpoint */
(function () {
    "use strict";

    function initializePingForm() {
        var form = document.querySelector("[data-ping-form]");
        if (!form) {
            return;
        }

        var submitButton = form.querySelector('button[type="submit"]');
        var status = form.querySelector("[data-ping-status]");
        if (!submitButton || !status) {
            return;
        }

        var endpoint = form.getAttribute("action");
        if (endpoint && endpoint.trim()) {
            status.hidden = true;
        } else {
            form.addEventListener("submit", function (event) {
                event.preventDefault();
                status.textContent = "No se pudo enviar el mensaje: falta configurar el endpoint de Formspree.";
            });
        }

        submitButton.disabled = false;
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializePingForm);
    } else {
        initializePingForm();
    }
}());
