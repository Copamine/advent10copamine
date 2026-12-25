const firebaseConfig = {
  apiKey: "AIzaSyD0CMibSSGLYKn0WLVkO5z_CmnWmpXP0BE",
  authDomain: "advent10copamine.firebaseapp.com",
  databaseURL: "https://advent10copamine-default-rtdb.firebaseio.com",
  projectId: "advent10copamine",
  storageBucket: "advent10copamine.firebasestorage.app",
  messagingSenderId: "647485791403",
  appId: "1:647485791403:web:88bffb088a7700f820ebee"
};

firebase.initializeApp(firebaseConfig);
const notebook = firebase.database().ref("gifts");
const tree = document.getElementById("tree");
const count = document.getElementById("count");
const hint = document.getElementById("hint");
const hangButton = document.getElementById("hangButton");
const cancelButton = document.getElementById("cancelButton");

const writeBox = document.getElementById("writeBox");
const form = document.getElementById("form");
const nameInput = document.getElementById("nameInput");
const messageInput = document.getElementById("messageInput");
const formCancel = document.getElementById("formCancel");

const readBox = document.getElementById("readBox");
const readGift = document.getElementById("readGift");
const readMessage = document.getElementById("readMessage");
const readName = document.getElementById("readName");
const closeButton = document.getElementById("closeButton");

let tapX = 0;
let tapY = 0;
let giftCount = 0;
let placing = false;
const giftSprites = [];

function showGift(gift) {
    const image = document.createElement("img");
    image.src = gift.picture;
    image.className = "gift";
    image.style.left = gift.x + "%";
    image.style.top = gift.y + "%";

    image.addEventListener("click", function () {
        readGift.src = gift.picture;
        readMessage.textContent = gift.message;
        readName.textContent = "from " + gift.name;
        readBox.showModal();
    });

    tree.appendChild(image);
    giftSprites.push({ el: image, x: gift.x });

    giftCount = giftCount + 1;
    count.textContent = "gifts: " + giftCount;
}

function resetGifts() {
    for (const item of giftSprites) {
        item.el.style.translate = "-50% -50%";
    }
}

notebook.on("child_added", function (snapshot) {
    showGift(snapshot.val());
});

hangButton.addEventListener("click", function () {
    placing = true;
    tree.classList.add("placing");
    hint.hidden = false;
    hangButton.hidden = true;
    cancelButton.hidden = false;
});

function stopPlacing() {
    placing = false;
    tree.classList.remove("placing");
    hint.hidden = true;
    hangButton.hidden = false;
    cancelButton.hidden = true;
}

cancelButton.addEventListener("click", stopPlacing);

tree.addEventListener("click", function (event) {
    if (!placing) return;

    const box = tree.getBoundingClientRect();
    const relX = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const rawRelY = (event.clientY - box.top) / box.height;

    const minY = 0.99; // bottom 10% strip (0.92 for bottom 8%, 0.85 for bottom 15%)
    const clampedRelY = Math.min(1, Math.max(minY, rawRelY));

    tapX = Math.round(relX * 100);
    tapY = Math.round(clampedRelY * 100);

    stopPlacing();
    writeBox.showModal();
});


form.addEventListener("submit", function (event) {
    event.preventDefault();
    const picture = form.querySelector("input[name='gift']:checked").value;

    notebook.push({
        name: nameInput.value.trim(),
        message: messageInput.value.trim(),
        picture: picture,
        x: tapX,
        y: tapY
    });

    messageInput.value = "";
    writeBox.close();
});

formCancel.addEventListener("click", function () {
    writeBox.close();
});

closeButton.addEventListener("click", function () {
    readBox.close();
});

const file = document.getElementById("file");
const audio = document.getElementById("audio");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

let audioCtx;
let analyzer;
let data;
let frameId = null;

function drawBlank() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 64; i++) {
        const barWidth = canvas.width / 64;
        const height = 1;

        ctx.fillRect(
            i * barWidth,
            canvas.height - height,
            barWidth - 1,
            height
        );
    }
    resetGifts();
}

drawBlank();

file.onchange = () => {
    if (!file.files.length) return;

    audio.src = URL.createObjectURL(file.files[0]);
};

audio.onplay = () => {
    if (!audioCtx) {
        audioCtx = new AudioContext();

        const source = audioCtx.createMediaElementSource(audio);
        analyzer = audioCtx.createAnalyser();

        source.connect(analyzer);
        analyzer.connect(audioCtx.destination);

        analyzer.fftSize = 128;
        analyzer.smoothingTimeConstant = 0.75;
        data = new Uint8Array(analyzer.frequencyBinCount);
    }

    audioCtx.resume();
    if (!frameId) {
        draw();
    }
};

audio.addEventListener("pause", function () {
    if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = null;
    }

    drawBlank();
});

function draw() {
    analyzer.getByteFrequencyData(data);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const barWidth = canvas.width / data.length;

    for (let i = 0; i < data.length; i++) {
        const height = data[i];

        ctx.fillRect(
            i * barWidth,
            canvas.height - height,
            barWidth - 1,
            height
        );
    }

    const canvasRect = canvas.getBoundingClientRect();
    const treeRect = tree.getBoundingClientRect();
    const scaleY = canvas.height ? canvasRect.height / canvas.height : 1;
    const canvasBottomInTree = canvasRect.bottom - treeRect.top;

    for (const item of giftSprites) {
        const binIndex = Math.min(
            data.length - 1,
            Math.max(0, Math.floor((item.x / 100) * data.length))
        );

        const barCssHeight = data[binIndex] * scaleY;
        const barTopInTree = canvasBottomInTree - barCssHeight;

        const restCenterY = item.el.offsetTop;
        const maxDrop = canvasBottomInTree - restCenterY;
        const deltaY = Math.min(maxDrop, barTopInTree - restCenterY);

        item.el.style.translate = `calc(-50%) calc(-50% + ${deltaY}px)`;
    }

    frameId = requestAnimationFrame(draw);
}
