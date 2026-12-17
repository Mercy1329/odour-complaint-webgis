// ------------------------------
// PAGE NAVIGATION
// ------------------------------

function showPage(pageName) {

    document.querySelectorAll(".page").forEach(function(page) {
        page.classList.remove("active");
    });

if (pageName === "map") {
    document.getElementById("map-page").classList.add("active");

    setTimeout(function() {
        map.invalidateSize();
    }, 300);
}
    else {

        document.getElementById(pageName).classList.add("active");

        if (pageName === "report") {

            setTimeout(function() {
                initializeReportMap();
            }, 100);

        }
    }
}

// ------------------------------
// LEAFLET MAP
// ------------------------------

let map = L.map("map").setView(
    [6.9271, 79.8612],
    10
);

// OpenStreetMap

L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "&copy; OpenStreetMap contributors"
    }
).addTo(map);


let existingComplaintsData = null;
let complaintLayer = L.layerGroup().addTo(map);
let communityLayer = L.layerGroup().addTo(map);

// Build existing complaint markers using the selected category
function applyCategoryFilter() {
    if (!existingComplaintsData) return;

    const selectedCategory =
        document.getElementById("categoryFilter").value;

    complaintLayer.clearLayers();

    const filteredFeatures =
        existingComplaintsData.features.filter(function(feature) {
            const category = feature.properties["Odour Category"];

            return selectedCategory === "All" ||
                   category === selectedCategory;
        });

    L.geoJSON({
        type: "FeatureCollection",
        features: filteredFeatures
    }, {
        pointToLayer: function(feature, latlng) {
            const category = feature.properties["Odour Category"];

            const colors = {
                "Wastewater": "blue",
                "Solid Waste": "green",
                "Sanitation": "orange",
                "Other": "red"
            };

            return L.circleMarker(latlng, {
                radius: 8,
                fillColor: colors[category] || "gray",
                color: "white",
                weight: 2,
                opacity: 1,
                fillOpacity: 0.85
            });
        },

        onEachFeature: function(feature, layer) {
            const p = feature.properties;

            layer.bindPopup(`
                <b>Location:</b> ${p.Location || "Not available"}<br>
                <b>Date:</b> ${p.Date || "Not available"}<br>
                <b>Odour Category:</b> ${p["Odour Category"] || "Not available"}<br>
                <b>Reported Problem:</b> ${p["Odour Type"] || "Not available"}<br>
                <b>Source:</b> ${p.Source || "Not available"}
            `);
        }
    }).eachLayer(function(layer) {
        complaintLayer.addLayer(layer);
    });
}

// Report Type filter
function applyReportTypeFilter() {
    const selectedType =
        document.getElementById("reportTypeFilter").value;

    if (selectedType === "All" || selectedType === "Existing") {
        if (!map.hasLayer(complaintLayer)) {
            complaintLayer.addTo(map);
        }
    } else {
        map.removeLayer(complaintLayer);
    }

    if (selectedType === "All" || selectedType === "Community") {
        if (!map.hasLayer(communityLayer)) {
            communityLayer.addTo(map);
        }
    } else {
        map.removeLayer(communityLayer);
    }
}

document.getElementById("categoryFilter")
    .addEventListener("change", applyCategoryFilter);

document.getElementById("reportTypeFilter")
    .addEventListener("change", applyReportTypeFilter);

// Load existing complaints
fetch("../data/existing_complaints.geojson")
    .then(response => {
        if (!response.ok) {
            throw new Error("Could not load existing complaints.");
        }
        return response.json();
    })
    .then(data => {
        existingComplaintsData = data;
        applyCategoryFilter();

        // Map legend
        const legend = L.control({ position: "bottomright" });

        legend.onAdd = function() {
            const div = L.DomUtil.create("div", "map-legend");

            div.innerHTML = `
                <h4>Odour Categories</h4>
                <div><span class="legend-circle wastewater"></span> Wastewater</div>
                <div><span class="legend-circle solid-waste"></span> Solid Waste</div>
                <div><span class="legend-circle sanitation"></span> Sanitation</div>
                <div><span class="legend-circle other"></span> Other</div>
            `;

            return div;
        };

        legend.addTo(map);
        applyReportTypeFilter();
    })
    .catch(error => {
        console.error("Error loading GeoJSON:", error);
    });


// Show Home when website opens

showPage("home");

// ===============================
// REPORT LOCATION MAP
// ===============================

let reportMap;
let reportMarker;

function initializeReportMap() {

    if (reportMap) {
        reportMap.invalidateSize();
        return;
    }

    reportMap = L.map("report-map").setView([7.2906, 80.6337], 7);

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution: "&copy; OpenStreetMap contributors"
        }
    ).addTo(reportMap);

    reportMap.on("click", function(e) {

        let lat = e.latlng.lat.toFixed(6);
        let lng = e.latlng.lng.toFixed(6);

        if (reportMarker) {
            reportMarker.setLatLng(e.latlng);
        } else {
            reportMarker = L.marker(e.latlng).addTo(reportMap);
        }

        document.getElementById("selectedLat").textContent = lat;
        document.getElementById("selectedLng").textContent = lng;
    });
}

// ===============================
// GET CURRENT LOCATION
// ===============================

document.getElementById("getLocation").addEventListener("click", function() {

    if (!navigator.geolocation) {
        alert("Geolocation is not supported by this browser.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function(position) {

            const lat = position.coords.latitude;
            const lng = position.coords.longitude;

            const location = [lat, lng];

            reportMap.setView(location, 15);

            if (reportMarker) {
                reportMarker.setLatLng(location);
            } else {
                reportMarker = L.marker(location).addTo(reportMap);
            }

            document.getElementById("selectedLat").textContent =
                lat.toFixed(6);

            document.getElementById("selectedLng").textContent =
                lng.toFixed(6);
        },

        function(error) {
            alert("Unable to get your location. Please select the location manually on the map.");
        }
    );
});

// ===============================
// SUBMIT REPORT TO GOOGLE SHEETS
// ===============================

const webAppURL = "https://script.google.com/macros/s/AKfycbwUMikjzCjy2__hD-GwrOBYA1KsfVct3_keSh123DpY0eSY8swIK8BanWNKEmP6CpbI4w/exec";

document.getElementById("submitReport").addEventListener("click", function() {

    const category = document.getElementById("odourCategory").value;
    const rating = document.querySelector('input[name="odourRating"]:checked');
    const frequency = document.getElementById("frequency").value;

    const latitude = document.getElementById("selectedLat").textContent;
    const longitude = document.getElementById("selectedLng").textContent;

    // Check required information
    if (category === "") {
        alert("Please select an odour category.");
        return;
    }

    if (!rating) {
        alert("Please select the odour strength.");
        return;
    }

    if (frequency === "") {
        alert("Please select how often you experience the odour.");
        return;
    }

    if (latitude === "Not selected" || longitude === "Not selected") {
        alert("Please select your location on the map.");
        return;
    }

    const reportData = {
        reportId: "ODR-" + Date.now(),
        ageGroup: document.getElementById("ageGroup").value,
        gender: document.getElementById("gender").value,
        odourCategory: category,
        odourRating: rating.value,
        frequency: frequency,
        effect: document.getElementById("effect").value,
        latitude: latitude,
        longitude: longitude,
        incidentDate: document.getElementById("incidentDate").value,
        incidentTime: document.getElementById("incidentTime").value,
        comment: document.getElementById("comment").value
    };

    fetch(webAppURL, {
        method: "POST",
        mode: "no-cors",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify(reportData)
    })
    .then(function() {
        alert("Thank you! Your odour report has been submitted.");

        document.querySelector(".report-form").reset();

        document.getElementById("selectedLat").textContent = "Not selected";
        document.getElementById("selectedLng").textContent = "Not selected";

        if (reportMarker) {
            reportMap.removeLayer(reportMarker);
            reportMarker = null;
        }
    })
    .catch(function(error) {
        console.error("Submission error:", error);
        alert("There was a problem submitting your report. Please try again.");
    });

});

// ===============================
// ===============================
// LOAD DASHBOARD + APPROVED REPORTS
// ===============================

function loadDashboardData(data) {

    // -------------------------------
    // DASHBOARD SUMMARY
    // -------------------------------

    document.getElementById("totalReports").textContent =
        data.totalReports;

    document.getElementById("approvedReports").textContent =
        data.approvedReports;

    // -------------------------------
    // APPROVED COMMUNITY REPORTS
    // -------------------------------

    data.reports.forEach(function(report) {

        const lat = parseFloat(report.Latitude);
        const lng = parseFloat(report.Longitude);

        if (isNaN(lat) || isNaN(lng)) {
            return;
        }

       
const category = report["Odour Category"];

const categoryColors = {
    "Wastewater": "blue",
    "Solid Waste": "green",
    "Sanitation": "orange",
    "Other": "red"
};

const marker = L.circleMarker([lat, lng], {
    radius: 9,
    fillColor: categoryColors[category] || "gray",
    color: "white",
    weight: 2,
    opacity: 1,
    fillOpacity: 0.9
});

        marker.bindPopup(`

            <b>Public Odour Report</b><br><br>

            <b>Odour Category:</b>
            ${report["Odour Category"] || "Not available"}<br>

            <b>Odour Strength:</b>
            ${report["Odour Rating"] || "Not available"} / 5<br>

            <b>Frequency:</b>
            ${report.Frequency || "Not available"}<br>

            <b>Date:</b>
            ${report["Date of Incident"] || "Not available"}<br>

            <b>Report ID:</b>
            ${report["Report ID"] || "Not available"}

        `);

        marker.addTo(communityLayer);

    });

    // -------------------------------
    // PIE CHART
    // -------------------------------

    const categoryCounts = {

        "Wastewater": 0,
        "Solid Waste": 0,
        "Sanitation": 0,
        "Other": 0

    };

    data.reports.forEach(function(report) {

        const category = report["Odour Category"];

        if (categoryCounts.hasOwnProperty(category)) {
            categoryCounts[category]++;
        }

    });

    const pieCanvas =
        document.getElementById("categoryPieChart");

    if (pieCanvas) {

        new Chart(pieCanvas.getContext("2d"), {

            type: "pie",

            data: {

                labels: [
                    "Wastewater",
                    "Solid Waste",
                    "Sanitation",
                    "Other"
                ],

                datasets: [{

                    data: [

                        categoryCounts["Wastewater"],
                        categoryCounts["Solid Waste"],
                        categoryCounts["Sanitation"],
                        categoryCounts["Other"]

                    ]

                }]

            },

            options: {

                responsive: true,

                maintainAspectRatio: false,

                plugins: {

                    legend: {
                        position: "bottom"
                    }

                }

            }

        });

    }

}


// JSONP LOAD
// ===============================

const script = document.createElement("script");

script.src = webAppURL + "?callback=loadDashboardData";

document.body.appendChild(script);


