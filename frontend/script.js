let mediaRecorder;
let audioChunks = [];
const maxTime = 15; // max recording seconds
let timer;

const button = document.getElementById("recordBtn");
const status = document.getElementById("status");
const result = document.getElementById("result");

button.addEventListener("mousedown", startRecording);
button.addEventListener("mouseup", stopRecording);

// Mobile support
button.addEventListener("touchstart", startRecording);
button.addEventListener("touchend", stopRecording);

async function startRecording() {
  status.innerText = "Recording...";
  audioChunks = [];

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  mediaRecorder = new MediaRecorder(stream);
  mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
  mediaRecorder.start();

  // Start maxTime timer
  let elapsed = 0;
  timer = setInterval(() => {
    elapsed++;
    if (elapsed >= maxTime) {
      stopRecording();
      alert("Maximum recording time reached (15 sec)");
    }
  }, 1000);
}

function stopRecording() {
  if (!mediaRecorder || mediaRecorder.state === "inactive") return;

  clearInterval(timer);
  mediaRecorder.stop();
  status.innerText = "Processing...";

  mediaRecorder.onstop = async () => {
    const audioBlob = new Blob(audioChunks, { type: "audio/webm" });

    const formData = new FormData();
    formData.append("file", audioBlob);

    try {
      const response = await fetch("/api/process-audio", {
        method: "POST",
        body: formData
      });

      const data = await response.json();

      // Play returned fluent audio
      const audio = new Audio(data.audio_url);
      audio.play();

      // Show fluent text
      result.innerText = data.fluent_text;

      status.innerText = "Done!";
    } catch (error) {
      console.error(error);
      status.innerText = "Error processing audio.";
    }
  };
}

