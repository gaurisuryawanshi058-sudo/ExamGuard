// =========================================
// EXAM REPORTS
// =========================================

if (document.body.dataset.requiredRole && sessionStorage.getItem("examGuardRole") !== document.body.dataset.requiredRole) {
    window.location.replace(`auth.html?role=${document.body.dataset.requiredRole}`);
}


// Summary elements

const examDuration =
    document.getElementById("exam-duration");

const reportAlertCount =
    document.getElementById("report-alert-count");

const reportStatus =
    document.getElementById("report-status");


// Detection Summary elements

const faceAlertCount =
    document.getElementById("face-alert-count");

const multipleFaceCount =
    document.getElementById("multiple-face-count");

const headMovementCount =
    document.getElementById("head-movement-count");

const phoneAlertCount =
    document.getElementById("phone-alert-count");

const obstructionCount =
    document.getElementById("obstruction-count");

const screenExitAlerts =
    document.getElementById("screen-exit-alerts");

const copyPasteCount =
    document.getElementById("copy-paste-count");

// Detection table

const reportTableBody =
    document.getElementById("report-table-body");


// Clear button

const clearReportButton =
    document.getElementById("clear-report");


// =========================================
// LOAD SAVED ALERTS
// =========================================

const savedAlerts =
    localStorage.getItem("examGuardAlerts");

let alerts = [];

if (savedAlerts) {

    try {

        alerts = JSON.parse(savedAlerts);

    } catch (error) {

        console.error(
            "Error reading saved alerts:",
            error
        );

        alerts = [];
    }
}


// =========================================
// LOAD EXAM DURATION
// =========================================

const savedDuration =
    localStorage.getItem("examDuration");

const configuredDuration =
    localStorage.getItem("examGuardDurationMinutes");

if (savedDuration && examDuration) {

    examDuration.textContent =
        savedDuration;

} else if (configuredDuration && examDuration) {

    examDuration.textContent =
        `${configuredDuration} minutes configured`;
}


// =========================================
// TOTAL ALERTS
// =========================================

if (reportAlertCount) {

    reportAlertCount.textContent =
        alerts.length;
}


// =========================================
// DETECTION COUNTS
// =========================================

let faceCount = 0;
let multipleFaceAlertsCount = 0;
let headMovementAlertsCount = 0;
let phoneCount = 0;
let cameraObstructionCount = 0;
let screenExitCount = 0;
let copyPasteAlertsCount = 0;


alerts.forEach(function (alert) {

    if (!alert.message) {
        return;
    }

    const message =
        alert.message.toLowerCase();


    // Face not detected

    if (
        message.includes("face not detected")
    ) {

        faceCount++;
    }


    // Multiple faces

    if (
        message.includes("multiple faces")
    ) {

        multipleFaceAlertsCount++;
    }


    // Head movement

    if (
        message.includes("head movement") ||
        message.includes("unusual head movement")
    ) {

        headMovementAlertsCount++;
    }


    // Phone

    if (
        message.includes("phone")
    ) {

        phoneCount++;
    }


    // Camera obstruction

    if (
        message.includes("camera obstruction") ||
        message.includes("obstruction")
    ) {

        cameraObstructionCount++;
    }


    // Screen exit

    if (
        message.includes("screen exit")
    ) {

        screenExitCount++;
    }

    if (message.includes("copy/paste")) {
        copyPasteAlertsCount++;
    }

});


// =========================================
// UPDATE DETECTION SUMMARY
// =========================================

if (faceAlertCount) {

    faceAlertCount.textContent =
        faceCount;
}


if (multipleFaceCount) {

    multipleFaceCount.textContent =
        multipleFaceAlertsCount;
}


if (headMovementCount) {

    headMovementCount.textContent =
        headMovementAlertsCount;
}


if (phoneAlertCount) {

    phoneAlertCount.textContent =
        phoneCount;
}


if (obstructionCount) {

    obstructionCount.textContent =
        cameraObstructionCount;
}


if (screenExitAlerts) {

    screenExitAlerts.textContent =
        screenExitCount;
}

if (copyPasteCount) {
    copyPasteCount.textContent =
        copyPasteAlertsCount;
}

// =========================================
// DISPLAY DETECTION EVENTS
// =========================================

function displayDetectionEvents() {

    if (!reportTableBody) {

        console.error(
            "Detection table not found."
        );

        return;
    }


    // No alerts

    if (alerts.length === 0) {

        reportTableBody.innerHTML = `
            <tr>
                <td colspan="4">
                    No detection events recorded.
                </td>
            </tr>
        `;

        return;
    }


    // Clear existing rows

    reportTableBody.innerHTML = "";


    // Add every alert

    alerts.forEach(function (alert) {

        const row =
            document.createElement("tr");


        // Get date and time

        let date = "-";
        let time = alert.time || "-";


        if (alert.timestamp) {

            const alertDate =
                new Date(alert.timestamp);


            if (!isNaN(alertDate.getTime())) {

                date =
                    alertDate.toLocaleDateString();

                time =
                    alertDate.toLocaleTimeString();
            }
        }


        row.innerHTML = `

            <td>
                ${date}
            </td>

            <td>
                ${time}
            </td>

            <td>
                ${alert.message || "Unknown Event"}
            </td>

            <td>
                <strong>
                    ${alert.severity || "Warning"}
                </strong>
            </td>

        `;


        reportTableBody.appendChild(row);

    });

}


// Run display function

displayDetectionEvents();


// =========================================
// REPORT STATUS
// =========================================

if (reportStatus) {

    if (alerts.length > 0) {

        reportStatus.textContent =
            "Alerts Detected";

    } else {

        reportStatus.textContent =
            "Completed";
    }
}


// =========================================
// CLEAR REPORT
// =========================================

if (clearReportButton) {

    clearReportButton.addEventListener(
        "click",
        function () {


            // Remove saved alerts

            localStorage.removeItem(
                "examGuardAlerts"
            );


            // Remove saved duration

            localStorage.removeItem(
                "examDuration"
            );


            // Reset local array

            alerts = [];


            // Reset summary

            if (reportAlertCount) {

                reportAlertCount.textContent =
                    "0";
            }


            if (faceAlertCount) {

                faceAlertCount.textContent =
                    "0";
            }


            if (multipleFaceCount) {

                multipleFaceCount.textContent =
                    "0";
            }


            if (headMovementCount) {

                headMovementCount.textContent =
                    "0";
            }


            if (phoneAlertCount) {

                phoneAlertCount.textContent =
                    "0";
            }


            if (obstructionCount) {

                obstructionCount.textContent =
                    "0";
            }


            if (screenExitAlerts) {

                screenExitAlerts.textContent =
                    "0";
            }

            if (copyPasteCount) {
                copyPasteCount.textContent = "0";
            }

            // Reset duration

            if (examDuration) {

                examDuration.textContent =
                    "00:00:00";
            }


            // Reset status

            if (reportStatus) {

                reportStatus.textContent =
                    "Completed";
            }


            // Reset table

            if (reportTableBody) {

                reportTableBody.innerHTML = `

                    <tr>

                        <td colspan="4">
                            No detection events recorded.
                        </td>

                    </tr>

                `;
            }

            if (window.ExamGuard) {
                window.ExamGuard.resetState();
            }


            console.log(
                "Exam report cleared."
            );

        }
    );
}