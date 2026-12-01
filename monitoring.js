const requiredRole = document.body.dataset.requiredRole;
const isExaminer = requiredRole === "examiner";

if (requiredRole && sessionStorage.getItem("examGuardRole") !== requiredRole) {
    window.location.replace(`auth.html?role=${requiredRole}`);
}

// =========================================
// AI FACE DETECTION
// =========================================

let faceDetector = null;
let faceDetectionRunning = false;
let lastFaceCheck = 0;

let noFaceStartTime = null;
let multipleFaceStartTime = null;

let lastNoFaceAlertTime = 0;
let lastMultipleFaceAlertTime = 0;

let lookingAwayStartTime = null;
let lastLookingAwayAlertTime = 0;

let objectDetector = null;
let objectDetectionRunning = false;

let phoneStartTime = null;
let phoneAlertedDuringPresence = false;

// Camera obstruction detection
let obstructionStartTime = null;
let lastObstructionAlertTime = 0;

// Copy-Paste Protection
let copyPasteProtectionEnabled = false;
let lastCopyPasteAlertTime = 0;

let examActive = false;
let screenExitReported = false;
let wasFullscreen = false;

// =========================================
// GET HTML ELEMENTS
// =========================================

const video = document.getElementById("camera");
const faceOverlay = document.getElementById("face-overlay");
const faceOverlayContext = faceOverlay ? faceOverlay.getContext("2d") : null;
const startButton = document.getElementById("start-camera");
const stopButton = document.getElementById("stop-camera");
const cameraStatus = document.getElementById("camera-status");
const cameraStatusCard = document.getElementById("camera-status-card");
const detectionStatus = document.getElementById("detection-status");
const examTimer = document.getElementById("exam-timer");
const cameraMessage = document.getElementById("camera-message");
const candidateStatus = document.getElementById("candidate-status");
const examinerDurationInput = document.getElementById("exam-duration");
const examinerExamCodeInput = document.getElementById("exam-code");
const alertCount = document.getElementById("alert-count");
const alertsContainer = document.getElementById("alerts-container");
const totalAlerts = document.getElementById("total-alerts");
const candidateDuration = document.getElementById("candidate-duration");

// =========================================
// VARIABLES
// =========================================

let cameraStream = null;
let timerInterval = null;
let elapsedSeconds = 0;
let configuredDurationMinutes = window.ExamGuard
    ? window.ExamGuard.getState().durationMinutes
    : Number(localStorage.getItem("examGuardDurationMinutes")) || 60;

let obstructionCheckInterval = null;

if (candidateDuration) {
    candidateDuration.textContent = `Exam duration: ${configuredDurationMinutes} minutes`;
}

// =========================================
// START CAMERA + EXAM SESSION
// =========================================

startButton.addEventListener("click", async function () {
    const examState = window.ExamGuard ? window.ExamGuard.getState() : null;

    if (isExaminer) {
        if (!examinerDurationInput.checkValidity()) {
            examinerDurationInput.reportValidity();
            return;
        }
        if (!examinerExamCodeInput.value.trim()) {
            examinerExamCodeInput.focus();
            examinerExamCodeInput.reportValidity();
            return;
        }
        const durationMinutes = Number(examinerDurationInput.value);
        const examCode = examinerExamCodeInput.value.trim().toUpperCase();
        examinerExamCodeInput.value = examCode;
        localStorage.setItem("examGuardDurationMinutes", durationMinutes);
        localStorage.removeItem("examGuardAlerts");
        alerts = [];
        if (alertCount) {
            alertCount.textContent = "0";
        }
        if (totalAlerts) {
            totalAlerts.textContent = "0";
        }
        if (window.ExamGuard) {
            window.ExamGuard.saveState({
                durationMinutes,
                examCode,
                status: "running",
                cameraEnabled: false,
                monitoring: true,
                startedAt: new Date().toISOString(),
                endedAt: null
            });
        }
        return;
    }

    if (examState && (examState.status !== "running" || !examState.monitoring)) {
        if (cameraStatus) {
            cameraStatus.textContent = "Waiting for Examiner";
            cameraStatus.classList.add("status-pending");
        }
        return;
    }

    configuredDurationMinutes = examState
        ? examState.durationMinutes
        : configuredDurationMinutes;
    if (candidateDuration) {
        candidateDuration.textContent = `Exam duration: ${configuredDurationMinutes} minutes`;
    }

    examActive = true;
    screenExitReported = false;
    wasFullscreen = Boolean(document.fullscreenElement);
    lastCopyPasteAlertTime = 0;
    phoneStartTime = null;
    phoneAlertedDuringPresence = false;

    if (cameraStatus) {
        cameraStatus.textContent = "Connecting Camera";
        cameraStatus.classList.remove("status-connected");
        cameraStatus.classList.add("status-pending");
    }
    if (cameraMessage) {
        cameraMessage.textContent = "Connecting to your camera...";
    }
    if (candidateStatus) {
        candidateStatus.textContent = "Allow camera access when your browser asks.";
    }

    // Request fullscreen
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen()
            .catch(function (error) {
                console.log(
                    "Fullscreen request failed:",
                    error
                );
            });
    }

    try {

        // Ask browser for camera
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
        });

        // Show camera
       // Show camera
video.srcObject = cameraStream;

// Make sure video starts playing
await video.play();

if (window.ExamGuard) {
    window.ExamGuard.saveState({ cameraEnabled: true });
}

cameraStream.getTracks().forEach((track) => {
    track.addEventListener("ended", () => {
        if (window.ExamGuard) {
            window.ExamGuard.saveState({ cameraEnabled: false });
        }
            stopCandidateCamera();
            if (cameraMessage) {
                cameraMessage.textContent = "Camera connection ended. Allow camera access and try again.";
            }
    }, { once: true });
});

// Update status
cameraStatus.textContent = "Camera Online";
cameraStatus.classList.add("status-connected");
cameraStatusCard.textContent = "Online";
detectionStatus.textContent = "Camera Ready";
if (cameraMessage) {
    cameraMessage.textContent = "Camera connected. Check your position before entering.";
}

// Start face detection
startFaceDetection();
objectDetectionRunning = true;
detectObjects();
startObstructionDetection();
startTimer();

enableCopyPasteProtection();

        console.log("Exam session started.");

    } catch (error) {

        console.error("Camera error:", error);

        cameraStatus.textContent = "Camera Error";
        cameraStatusCard.textContent = "Error";
        cameraStatus.classList.remove("status-connected");
        if (window.ExamGuard) {
            window.ExamGuard.saveState({ cameraEnabled: false });
        }
        if (candidateStatus) {
            candidateStatus.textContent = "ExamGuard could not access your camera. Check browser permissions, then try again.";
        }
        if (cameraMessage) {
            cameraMessage.textContent = "Camera unavailable. Allow camera permission in your browser and try again.";
        }
    }
});

// =========================================
// STOP CAMERA + EXAM SESSION
// =========================================

if (stopButton) {
    stopButton.addEventListener("click", function () {

        if (isExaminer) {
            if (window.ExamGuard) {
                window.ExamGuard.saveState({
                    status: "ended",
                    cameraEnabled: false,
                    monitoring: false,
                    endedAt: new Date().toISOString()
                });
            }
            cameraStatus.textContent = "Candidate Camera Offline";
            cameraStatusCard.textContent = "Offline";
            detectionStatus.textContent = "Monitoring Stopped";
            return;
        }

        examActive = false;
    
// Stop face detection
faceDetectionRunning = false;
objectDetectionRunning = false;

disableCopyPasteProtection();

obstructionStartTime = null;

if (obstructionCheckInterval !== null) {
    clearInterval(obstructionCheckInterval);
    obstructionCheckInterval = null;
}

    // Stop camera
    if (cameraStream) {

        const tracks = cameraStream.getTracks();

        tracks.forEach(function (track) {
            track.stop();
        });

        video.srcObject = null;
        cameraStream = null;
    }

    // Stop timer
    stopTimer();

    // Update status
    cameraStatus.textContent = "Camera Offline";
    cameraStatusCard.textContent = "Offline";
    detectionStatus.textContent = "Not Started";

    console.log("Exam session stopped.");
    });
}

function stopCandidateCamera() {
    examActive = false;
    faceDetectionRunning = false;
    objectDetectionRunning = false;
    disableCopyPasteProtection();

    if (obstructionCheckInterval !== null) {
        clearInterval(obstructionCheckInterval);
        obstructionCheckInterval = null;
    }

    if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        video.srcObject = null;
        cameraStream = null;
    }

    stopTimer();

    if (cameraStatus) {
        cameraStatus.textContent = "Camera Offline";
        cameraStatus.classList.remove("status-connected");
    }
    if (cameraStatusCard) {
        cameraStatusCard.textContent = "Offline";
    }
    if (detectionStatus) {
        detectionStatus.textContent = "Monitoring Stopped";
    }
    if (cameraMessage) {
        cameraMessage.textContent = "Monitoring has ended. Your camera is off.";
    }
}

window.addEventListener("storage", (event) => {
    if (isExaminer || event.key !== "examGuardState") {
        return;
    }

    const currentState = window.ExamGuard.getState();
    if (currentState.status !== "running" || !currentState.monitoring) {
        stopCandidateCamera();
    }
});

window.addEventListener("beforeunload", () => {
    if (!isExaminer && cameraStream && window.ExamGuard) {
        window.ExamGuard.saveState({ cameraEnabled: false });
    }
});

// =========================================
// START TIMER
// =========================================

function startTimer() {

    // Prevent multiple timers
    if (timerInterval !== null) {
        return;
    }

    timerInterval = setInterval(function () {

        elapsedSeconds++;

        updateTimerDisplay();

        if (elapsedSeconds >= configuredDurationMinutes * 60) {
            if (window.ExamGuard) {
                window.ExamGuard.saveState({
                    status: "ended",
                    monitoring: false,
                    cameraEnabled: false,
                    endedAt: new Date().toISOString()
                });
            }
            stopCandidateCamera();
            if (candidateDuration) {
                candidateDuration.textContent = "Exam duration reached. You may close this session.";
            }
        }

    }, 1000);
}

// =========================================
// STOP TIMER
// =========================================

function stopTimer() {

    clearInterval(timerInterval);
    timerInterval = null;

    // Save exam duration for Reports page
    localStorage.setItem(
        "examDuration",
        examTimer.textContent
    );
}
// =========================================
// DISPLAY TIMER
// =========================================

function updateTimerDisplay() {

    const hours =
        Math.floor(elapsedSeconds / 3600);

    const minutes =
        Math.floor(
            (elapsedSeconds % 3600) / 60
        );

    const seconds =
        elapsedSeconds % 60;

    const formattedHours =
        String(hours).padStart(2, "0");

    const formattedMinutes =
        String(minutes).padStart(2, "0");

    const formattedSeconds =
        String(seconds).padStart(2, "0");

    examTimer.textContent =
        formattedHours +
        ":" +
        formattedMinutes +
        ":" +
        formattedSeconds;
}

// =========================================
// ALERT SYSTEM
// =========================================

let alerts = [];
try {
    alerts = JSON.parse(localStorage.getItem("examGuardAlerts") || "[]");
} catch (error) {
    console.error("Unable to load saved monitoring alerts:", error);
}

if (alertCount) {
    alertCount.textContent = alerts.length;
}
if (totalAlerts) {
    totalAlerts.textContent = alerts.length;
}


// =========================================
// CREATE ALERT
// =========================================

function createAlert(message) {

   const currentTime = new Date();

const time =
    currentTime.toLocaleTimeString();

let severity = "Warning";

const alert = {
    time: time,
    timestamp: currentTime.toISOString(),
    message: message,
    severity: severity
};

    // Add alert
    alerts.push(alert);

    // Update alert counter
    if (alertCount) {
        alertCount.textContent = alerts.length;
    }

    if (totalAlerts) {
        totalAlerts.textContent = alerts.length;
    }

    // Display alert
    displayAlert(alert);

    // Save alerts
    localStorage.setItem(
        "examGuardAlerts",
        JSON.stringify(alerts)
    );
}

window.addEventListener("storage", function (event) {
    if (event.key !== "examGuardAlerts") {
        return;
    }

    try {
        alerts = JSON.parse(event.newValue || "[]");
    } catch (error) {
        console.error("Unable to sync saved monitoring alerts:", error);
        return;
    }

    if (alertCount) {
        alertCount.textContent = alerts.length;
    }
    if (totalAlerts) {
        totalAlerts.textContent = alerts.length;
    }
    if (alertsContainer) {
        alertsContainer.replaceChildren();
        if (alerts.length === 0) {
            const emptyMessage = document.createElement("div");
            emptyMessage.className = "no-alerts";
            emptyMessage.textContent = "No alerts detected.";
            alertsContainer.appendChild(emptyMessage);
        } else {
            alerts.slice().reverse().forEach(displayAlert);
        }
    }
});

// =========================================
// DISPLAY ALERT
// =========================================

function displayAlert(alert) {

    // Remove "No alerts detected"
    if (!alertsContainer) {
        return;
    }

    const noAlerts = alertsContainer.querySelector(".no-alerts");

    if (noAlerts) {
        noAlerts.remove();
    }

    // Create alert element
    const alertElement =
        document.createElement("div");

    alertElement.className =
        "alert-item";

    alertElement.innerHTML = `
        <div class="alert-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 21 19H3z"/><path d="M12 9v4m0 3h.01"/></svg>
        </div>

        <div class="alert-content">
            <strong>
                ${alert.message}
            </strong>

            <span>
                ${alert.time}
            </span>

            <small class="alert-severity ${alert.severity.toLowerCase()}">
                ${alert.severity}
            </small>
        </div>
    `;

    // Add newest alert at the top
    alertsContainer.prepend(
        alertElement
    );
}

// =========================================
// INITIALIZE AI FACE DETECTION
// =========================================

async function initializeFaceDetection() {

    try {

        console.log("Loading Face Detection AI...");

        // Load MediaPipe
        const visionModule = await import(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/vision_bundle.mjs"
        );

        const FaceDetector =
    visionModule.FaceDetector;

const ObjectDetector =
    visionModule.ObjectDetector;

const FilesetResolver =
    visionModule.FilesetResolver;
        // Load MediaPipe WASM
        const vision =
            await FilesetResolver.forVisionTasks(
                "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm"
            );

        // Create face detector
        faceDetector =
            await FaceDetector.createFromOptions(
                vision,
                {
                    baseOptions: {
                        modelAssetPath:
                            "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite"
                    },

                    runningMode: "VIDEO",

                    minDetectionConfidence: 0.5
                }
            );

            // =========================================
// INITIALIZE OBJECT DETECTOR
// =========================================

objectDetector =
    await ObjectDetector.createFromOptions(
        vision,
        {
            baseOptions: {
                modelAssetPath:
                    "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite"
            },

            runningMode: "VIDEO",

            maxResults: 20,

            scoreThreshold: 0.3
        }
    );

console.log("Object Detection AI loaded successfully.");

        console.log("Face Detection AI loaded successfully.");

        detectionStatus.textContent = "AI Ready";

    } catch (error) {

        console.error(
            "Face Detection AI Error:",
            error
        );

        detectionStatus.textContent =
            "AI Error";

    }
}


// =========================================
// START FACE DETECTION
// =========================================

function startFaceDetection() {

    if (!faceDetector) {

        console.log(
            "Face detector is not ready yet. Waiting..."
        );

        setTimeout(function () {
            startFaceDetection();
        }, 500);

        return;
    }

    faceDetectionRunning = true;

    console.log("Face detection started.");

    detectFace();
}

// =========================================
// FACE DETECTION LOOP
// =========================================

function detectFace() {

    if (!faceDetectionRunning) {
        return;
    }

    if (
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
    ) {

        const currentTime = performance.now();

        // Check approximately 10 times per second
        if (currentTime - lastFaceCheck >= 100) {

            lastFaceCheck = currentTime;

            try {

                const result =
                    faceDetector.detectForVideo(
                        video,
                        currentTime
                    );

                const faceCount =
                    result.detections.length;

                console.log(
                    "Faces detected:",
                    faceCount
                );


                // =====================================
                // ONE FACE = NORMAL
                // =====================================

                if (faceCount === 1) {

    detectionStatus.textContent =
        "Face Detected";

    // Reset warning timers
    noFaceStartTime = null;
    multipleFaceStartTime = null;

    // =====================================
    // HEAD MOVEMENT DETECTION
    // =====================================

    const face = result.detections[0];

    const boundingBox =
        face.boundingBox;
    
    drawFixedFaceBox(boundingBox);

    const faceCenterX =
        boundingBox.originX +
        (boundingBox.width / 2);

    const videoCenterX =
        video.videoWidth / 2;

    // Calculate how far the face is
    // from the center of the camera
    const horizontalDifference =
        Math.abs(faceCenterX - videoCenterX);

    // Consider the person looking/moving
    // away if face is far from center
    const lookingAway =
    horizontalDifference >
    video.videoWidth * 0.20;

    if (lookingAway) {

        detectionStatus.textContent =
            "Head Movement Detected";

        // Start counting movement duration
        if (lookingAwayStartTime === null) {

            lookingAwayStartTime =
                Date.now();
        }

        const lookingAwayDuration =
            Date.now() -
            lookingAwayStartTime;

        // Alert after 3 seconds
        if (
            lookingAwayDuration >= 3000 &&
            Date.now() - lastLookingAwayAlertTime >= 10000
        ) {

            createAlert(
                "Unusual head movement detected"
            );

            lastLookingAwayAlertTime =
                Date.now();
        }

    } else {

        // Face is back near the center
        lookingAwayStartTime = null;
    }
}

                // =====================================
                // NO FACE
                // =====================================

                else if (faceCount === 0) {


                    detectionStatus.textContent =
                        "No Face Detected";

                    multipleFaceStartTime = null;

                    // Start counting no-face duration
                    if (noFaceStartTime === null) {
                        noFaceStartTime = Date.now();
                    }

                    const noFaceDuration =
                        Date.now() - noFaceStartTime;

                    // Alert after 5 seconds
                    if (
                        noFaceDuration >= 5000 &&
                        Date.now() - lastNoFaceAlertTime >= 10000
                    ) {

                        createAlert(
                            "Face not detected"
                        );

                        lastNoFaceAlertTime =
                            Date.now();
                    }
                }

    
      // =====================================
      // MULTIPLE FACES
      // =====================================          
    
      else {

    detectionStatus.textContent =
        "Multiple Faces Detected";

    noFaceStartTime = null;

    console.log("MULTIPLE FACES DETECTED");

    if (multipleFaceStartTime === null) {
        multipleFaceStartTime = Date.now();

        console.log(
            "Multiple face timer started."
        );
    }

    const multipleFaceDuration =
        Date.now() - multipleFaceStartTime;

    console.log(
        "Multiple face duration:",
        multipleFaceDuration,
        "ms"
    );

    if (
        multipleFaceDuration >= 2000 &&
        Date.now() -
        lastMultipleFaceAlertTime >= 10000
    ) {

        console.log(
            "Creating multiple face alert..."
        );

        createAlert(
            "Multiple faces detected"
        );

        lastMultipleFaceAlertTime =
            Date.now();

                multipleFaceStartTime = null;
    }

    }

} catch (error) {

    console.error(
        "Face detection error:",
        error
    );

}

        }

    }

    requestAnimationFrame(detectFace);
}

// =========================================
// LOAD AI
// =========================================

if (!isExaminer) {
    initializeFaceDetection();
}

// =========================================
// PHONE / OBJECT DETECTION
// =========================================

function detectObjects() {

    if (!objectDetectionRunning) {
        return;
    }

    if (!objectDetector) {
        requestAnimationFrame(detectObjects);
        return;
    }

    if (
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
    ) {

        try {

            const currentTime =
                performance.now();

            const result =
                objectDetector.detectForVideo(
                    video,
                    currentTime
                );

            const detections =
                result.detections;

            let phoneDetected = false;

            // Check detected objects
            detections.forEach(function (detection) {

                if (
                    detection.categories &&
                    detection.categories.length > 0
                ) {

                    const category =
                        detection.categories[0];

                    const objectName =
                        category.categoryName.toLowerCase();

                    const confidence =
                        category.score;

                    console.log(
                        "Object:",
                        objectName,
                        "Confidence:",
                        confidence
                    );

                    if (
                        objectName === "cell phone" ||
                        objectName === "phone" ||
                        objectName === "mobile phone" ||
                        objectName === "cellphone"
                    ) {

                        phoneDetected = true;
                    }
                }
            });


            // =====================================
            // PHONE DETECTED
            // =====================================

            if (phoneDetected) {

    console.log("Phone detected.");

    // Start counting phone duration
    if (phoneStartTime === null) {

        phoneStartTime = Date.now();

        console.log(
            "Phone timer started."
        );
    }

    const phoneDuration =
        Date.now() - phoneStartTime;

    console.log(
        "Phone visible for:",
        phoneDuration,
        "ms"
    );

    // Confirm briefly to filter one-frame false positives.
    if (phoneDuration >= 750 && !phoneAlertedDuringPresence) {

        console.log(
            "Creating phone alert..."
        );

        createAlert(
            "Possible phone detected"
        );

        phoneAlertedDuringPresence = true;
    }

} else {

    // Phone is no longer detected
    phoneStartTime = null;
    phoneAlertedDuringPresence = false;
}

        }

        catch (error) {

            console.error(
                "Object detection error:",
                error
            );
        }
    }

    requestAnimationFrame(
        detectObjects
    );
}

// ===============================
// CAMERA OBSTRUCTION DETECTION
// ===============================

function startObstructionDetection() {

    console.log("Camera obstruction detection started.");

    // Prevent multiple intervals
    if (obstructionCheckInterval !== null) {
        clearInterval(obstructionCheckInterval);
    }

    obstructionCheckInterval = setInterval(function () {

        if (!cameraStream || video.readyState < 2) {
            return;
        }

        try {

            const canvas = document.createElement("canvas");
            const context = canvas.getContext("2d", {
                willReadFrequently: true
            });

            canvas.width = 100;
            canvas.height = 75;

            context.drawImage(
                video,
                0,
                0,
                canvas.width,
                canvas.height
            );

            const imageData = context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height
            );

            const pixels = imageData.data;

            let totalBrightness = 0;

            for (let i = 0; i < pixels.length; i += 4) {

                const red = pixels[i];
                const green = pixels[i + 1];
                const blue = pixels[i + 2];

                const brightness =
                    (red + green + blue) / 3;

                totalBrightness += brightness;
            }

            const totalPixels = pixels.length / 4;

            const averageBrightness =
                totalBrightness / totalPixels;

            console.log(
                "Camera brightness:",
                averageBrightness.toFixed(2)
            );

            // Camera considered obstructed if brightness is very low
            if (averageBrightness < 50) {

                console.log("Camera obstruction detected.");

                if (obstructionStartTime === null) {

                    obstructionStartTime = Date.now();

                    console.log(
                        "Obstruction timer started."
                    );
                }

                const obstructionDuration =
                    Date.now() - obstructionStartTime;

                console.log(
                    "Obstruction duration:",
                    obstructionDuration,
                    "ms"
                );

                // Obstructed continuously for 3 seconds
                if (
                    obstructionDuration >= 3000 &&
                    Date.now() - lastObstructionAlertTime >= 10000
                ) {

                    console.log(
                        "Sending camera obstruction alert."
                    );

                    createAlert(
                        "Camera Obstruction Detected"
                    );

                    lastObstructionAlertTime =
                        Date.now();

                    // Reset timer after alert
                    obstructionStartTime = null;
                }

            } else {

                // Camera is normal again
                obstructionStartTime = null;
            }

        } catch (error) {

            console.error(
                "Obstruction detection error:",
                error
            );
        }

    }, 1000);
}

// =========================================
// SAVE EXAM DURATION WHEN PAGE IS CLOSED
// =========================================

window.addEventListener("beforeunload", function () {

    if (elapsedSeconds > 0) {

        localStorage.setItem(
            "examDuration",
            examTimer.textContent
        );

    }

});

// =========================================
// COPY-PASTE PROTECTION
// =========================================

function handleCopyPasteAttempt(event) {
    if (!copyPasteProtectionEnabled) {
        return;
    }

    event.preventDefault();

    const currentTime = Date.now();

    if (currentTime - lastCopyPasteAlertTime >= 10000) {
        createAlert("Copy/Paste Attempt Detected");
        lastCopyPasteAlertTime = currentTime;
    }

    console.log("Copy/Paste action blocked.");
}

function handleContextMenu(event) {
    if (!copyPasteProtectionEnabled) {
        return;
    }

    event.preventDefault();

    const currentTime = Date.now();

    if (currentTime - lastCopyPasteAlertTime >= 10000) {
        createAlert("Right-Click Attempt Detected");
        lastCopyPasteAlertTime = currentTime;
    }

    console.log("Right-click blocked.");
}

function enableCopyPasteProtection() {
    copyPasteProtectionEnabled = true;

    document.addEventListener("copy", handleCopyPasteAttempt);
    document.addEventListener("paste", handleCopyPasteAttempt);
    document.addEventListener("cut", handleCopyPasteAttempt);
    document.addEventListener("contextmenu", handleContextMenu);

    console.log("Copy/Paste protection enabled.");
}

function disableCopyPasteProtection() {
    copyPasteProtectionEnabled = false;

    document.removeEventListener("copy", handleCopyPasteAttempt);
    document.removeEventListener("paste", handleCopyPasteAttempt);
    document.removeEventListener("cut", handleCopyPasteAttempt);
    document.removeEventListener("contextmenu", handleContextMenu);

    console.log("Copy/Paste protection disabled.");
}

// =========================================
// FACE DETECTION BOX
// =========================================

// =========================================
// FIXED FACE MONITORING BOX
// =========================================

function drawFixedFaceBox(boundingBox = null) {

    if (!faceOverlay || !video) {
        return;
    }

    faceOverlay.width = video.clientWidth;
    faceOverlay.height = video.clientHeight;

    const width = faceOverlay.width;
    const height = faceOverlay.height;

    faceOverlayContext.clearRect(
        0,
        0,
        width,
        height
    );

    // Fixed square
    const boxSize =
        Math.min(width, height) * 0.45;

    const boxX =
        (width - boxSize) / 2;

    const boxY =
        (height - boxSize) / 2;

    // =========================================
    // SHADOW OUTSIDE THE SQUARE
    // =========================================

    faceOverlayContext.fillStyle =
        "rgba(0, 0, 0, 0.45)";

    faceOverlayContext.fillRect(
        0,
        0,
        width,
        height
    );

    // Clear the inside of square
    faceOverlayContext.save();

    faceOverlayContext.globalCompositeOperation =
        "destination-out";

    faceOverlayContext.fillRect(
        boxX,
        boxY,
        boxSize,
        boxSize
    );

    faceOverlayContext.restore();

    // =========================================
    // CHECK FACE POSITION
    // =========================================

    let faceInsideSquare = false;

    if (boundingBox) {

        const scaleX =
            width / video.videoWidth;

        const scaleY =
            height / video.videoHeight;

        const faceCenterX =
            (
                boundingBox.originX +
                boundingBox.width / 2
            ) * scaleX;

        const faceCenterY =
            (
                boundingBox.originY +
                boundingBox.height / 2
            ) * scaleY;

        faceInsideSquare =
            faceCenterX >= boxX &&
            faceCenterX <= boxX + boxSize &&
            faceCenterY >= boxY &&
            faceCenterY <= boxY + boxSize;
    }

    // =========================================
    // BORDER COLOR
    // =========================================

    if (faceInsideSquare) {

        faceOverlayContext.strokeStyle =
            "#00ff66";

    } else {

        faceOverlayContext.strokeStyle =
            "#ffffff";
    }

    faceOverlayContext.lineWidth = 4;

    faceOverlayContext.strokeRect(
        boxX,
        boxY,
        boxSize,
        boxSize
    );
}


// =========================================
// EXAM SCREEN PROTECTION
// =========================================

document.addEventListener("visibilitychange", function () {

    if (!examActive) {
        return;
    }

    if (document.hidden) {

        console.log("Candidate left the exam screen.");

        reportScreenExit();
    } else {
        screenExitReported = false;
    }
});


// Detect fullscreen exit
document.addEventListener("fullscreenchange", function () {

    if (!examActive) {
        return;
    }

    if (document.fullscreenElement) {
        wasFullscreen = true;
        screenExitReported = false;
    } else if (wasFullscreen) {

        console.log("Candidate exited fullscreen.");

        wasFullscreen = false;
        reportScreenExit();

        detectionStatus.textContent =
            "Screen Exit Detected";
    }
});


// Create screen-exit alert
function reportScreenExit() {
    if (screenExitReported) {
        return;
    }

    screenExitReported = true;

    createAlert(
        "Exam screen exit detected"
    );

    detectionStatus.textContent =
        "Screen Exit Detected";
}