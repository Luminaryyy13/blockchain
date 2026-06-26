let userSigner = null;
let userWalletAddress = "";
let pendingCertData = null; 
let currentBlockNum = 0;

// Data Dummy 
let globalCertificates = [
    { id: "CERT-001", nama: "Budi Santoso", kursus: "Blockchain Developer", instansi: "Universitas Indonesia", status: "valid", tx: "0xa3f5e2c1d8b9...", tgl: "2026-01-15" },
    { id: "CERT-002", nama: "Siti Rahayu", kursus: "Smart Contract Auditing", instansi: "ITB", status: "valid", tx: "0xb7d3a9f1c2e5...", tgl: "2026-02-22" },
    { id: "CERT-003", nama: "Ahmad Fauzi", kursus: "DeFi Engineering", instansi: "UGM", status: "valid", tx: "0xc9e1b5d7a3f2...", tgl: "2026-03-10" },
    { id: "CERT-004", nama: "Dewi Lestari", kursus: "Web3 Frontend Dev", instansi: "Politeknik Jakarta", status: "pending", tx: "0xd1f3c7e9b5a4...", tgl: "2026-04-01" },
    { id: "CERT-005", nama: "Rizky Pratama", kursus: "Zero Knowledge Proofs", instansi: "Universitas Brawijaya", status: "valid", tx: "0xe3g5a1f7c9b6...", tgl: "2026-05-18" },
    { id: "CERT-006", nama: "Maya Putri", kursus: "Cryptography & Security", instansi: "Universitas Brawijaya", status: "valid", tx: "0xf4h6b2g8d0c7...", tgl: "2026-06-02" }
];

window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('certTanggal').valueAsDate = new Date();
    renderGallery();
    updateDashboardRealtime();
});

// Sistem Notifikasi Toast
function showToast(message, type = "info") {
    const toastContainer = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast-msg ${type}`;
    let icon = "fa-circle-info";
    if (type === "error") icon = "fa-triangle-exclamation";
    if (type === "success") icon = "fa-circle-check";

    toast.innerHTML = `<i class="fa-solid ${icon}"></i> ${message}`;
    toastContainer.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3500);
}

// Navigasi Tab
function switchTab(targetPage, menuElement) {
    document.querySelectorAll('.app-page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.menu-link').forEach(m => m.classList.remove('active'));
    document.getElementById(targetPage + 'Page').classList.add('active');
    
    if(menuElement) menuElement.classList.add('active');
    const titles = {'dashboard':'Dashboard', 'terbitkan':'Terbitkan Sertifikat', 'verifikasi':'Verifikasi Sertifikat', 'galeri':'Galeri'};
    document.getElementById('pageTitle').innerText = titles[targetPage];
    
    if(targetPage === 'terbitkan') resetForm();
}

// Hubungkan MetaMask
async function connectMetaMask() {
    if (typeof window.ethereum !== 'undefined') {
        try {
            const provider = new ethers.providers.Web3Provider(window.ethereum);
            await provider.send("eth_requestAccounts", []);
            userSigner = provider.getSigner();
            userWalletAddress = await userSigner.getAddress();
            
            const btn = document.getElementById("walletBtn");
            btn.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${userWalletAddress.substring(0, 6)}...${userWalletAddress.substring(38)}`;
            btn.classList.add('active-state');
            
            const network = await provider.getNetwork();
            document.getElementById("networkName").innerText = network.chainId === 31337 ? "Hardhat Local" : network.name;
            document.getElementById("contractAddress").innerText = `${userWalletAddress.substring(0, 6)}...${userWalletAddress.substring(38)}`;
            
            currentBlockNum = await provider.getBlockNumber();
            document.getElementById("ethBlockDisplay").innerText = currentBlockNum.toLocaleString();
            
            showToast("MetaMask berhasil dihubungkan!", "success");
        } catch (err) { showToast("Koneksi MetaMask dibatalkan.", "error"); }
    } else { showToast("MetaMask tidak terdeteksi di browser ini!", "error"); }
}

async function computeTextHash(text) {
    const msgBuffer = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// Step 1: Validasi
async function showConfirmation() {
    if (!userSigner) return showToast("Harap hubungkan dompet MetaMask terlebih dahulu!", "error");

    const name = document.getElementById('certNama').value.trim();
    const email = document.getElementById('certEmail').value.trim();
    const course = document.getElementById('certKursus').value.trim();
    const publisher = document.getElementById('certPenerbit').value.trim();
    const dateValue = document.getElementById('certTanggal').value;
    const grade = document.getElementById('certNilai').value.trim();
    const errBox = document.getElementById('formErrorBox');

    if (!name || !email || !course || !publisher || !grade) {
        errBox.className = "response-status error";
        errBox.innerHTML = "<i class='fa-solid fa-circle-exclamation'></i> Harap isi seluruh kolom formulir!";
        errBox.style.display = "block";
        return;
    }
    errBox.className = "response-status hidden";

    const rawData = { name, email, course, publisher, dateValue, grade };
    const payloadString = JSON.stringify(rawData);
    const dataHash = await computeTextHash(payloadString);

    pendingCertData = { ...rawData, hash: dataHash, payload: payloadString };

    document.getElementById('c_nama').innerText = name;
    document.getElementById('c_email').innerText = email;
    document.getElementById('c_kursus').innerText = course;
    document.getElementById('c_penerbit').innerText = publisher;
    document.getElementById('c_tanggal').innerText = dateValue;
    document.getElementById('c_nilai').innerText = grade;
    document.getElementById('c_hash').innerText = dataHash;

    document.getElementById('stepForm').classList.remove('active');
    document.getElementById('stepConfirm').classList.add('active');
}

function backToForm() {
    document.getElementById('stepConfirm').classList.remove('active');
    document.getElementById('stepForm').classList.add('active');
}

// Step 2: Blockchain
async function submitToBlockchain() {
    if (!pendingCertData) return;
    const btn = document.querySelector('.btn-primary-purple');
    btn.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Memproses Node...";
    btn.disabled = true;

    try {
        const hexPayload = ethers.utils.hexlify(ethers.utils.toUtf8Bytes(pendingCertData.payload));
        const burnAddress = "0x000000000000000000000000000000000000dEaD";

        const tx = await userSigner.sendTransaction({ to: burnAddress, value: ethers.utils.parseEther("0"), data: hexPayload });
        const receipt = await tx.wait();
        const txHash = receipt.transactionHash;
        
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        currentBlockNum = await provider.getBlockNumber();
        document.getElementById("ethBlockDisplay").innerText = currentBlockNum.toLocaleString();

        const certID = "CERT-" + pendingCertData.hash.substring(0,4).toUpperCase();
        const svgString = generateCertificateSVG(pendingCertData, currentBlockNum, txHash, certID);
        
        document.getElementById('certPreviewSVG').innerHTML = svgString;
        window.currentSVGData = svgString;
        window.currentCertFileName = `${certID}-${pendingCertData.name.replace(/\s+/g, '_')}.svg`;

        document.getElementById('final_sha').innerText = pendingCertData.hash;
        document.getElementById('final_tx').innerText = txHash;

        globalCertificates.unshift({ id: certID, nama: pendingCertData.name, kursus: pendingCertData.course, instansi: pendingCertData.publisher, status: "valid", tx: txHash, tgl: pendingCertData.dateValue });
        renderGallery();
        updateDashboardRealtime(); 

        document.getElementById('stepConfirm').classList.remove('active');
        document.getElementById('stepSuccess').classList.add('active');
        showToast("Sertifikat berhasil dikunci di Blockchain!", "success");

    } catch (e) {
        showToast("Transaksi Dibatalkan.", "error");
    } finally {
        btn.innerHTML = "Daftarkan ke Blockchain";
        btn.disabled = false;
    }
}

function copyText(elementId) {
    const text = document.getElementById(elementId).innerText;
    navigator.clipboard.writeText(text);
    showToast("Hash berhasil disalin!", "info");
}

function resetForm() {
    document.getElementById('stepSuccess').classList.remove('active');
    document.getElementById('stepConfirm').classList.remove('active');
    document.getElementById('stepForm').classList.add('active');
    pendingCertData = null;
    document.getElementById('certNama').value = "";
    document.getElementById('certEmail').value = "";
    document.getElementById('certKursus').value = "";
    document.getElementById('certNilai').value = "";
    document.getElementById('certPenerbit').value = "";
}

// Generator SVG Sertifikat
function generateCertificateSVG(data, block, txHash, certID) {
    return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 550" width="100%" height="100%" style="background-color: #f8fafc; font-family: 'Arial', sans-serif;">
        <rect x="15" y="15" width="770" height="520" rx="10" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2"/>
        <rect x="30" y="30" width="740" height="490" fill="none" stroke="#6366f1" stroke-width="1" stroke-opacity="0.2"/>
        <circle cx="45" cy="45" r="5" fill="#cbd5e1" opacity="0.6"/>
        <circle cx="755" cy="45" r="5" fill="#cbd5e1" opacity="0.6"/>
        <circle cx="45" cy="505" r="5" fill="#cbd5e1" opacity="0.6"/>
        <circle cx="755" cy="505" r="5" fill="#cbd5e1" opacity="0.6"/>
        <circle cx="400" cy="100" r="40" fill="#f1f5f9"/>
        <text x="400" y="115" font-size="30" text-anchor="middle">🏆</text>
        <text x="400" y="160" font-size="12" font-weight="bold" fill="#6366f1" letter-spacing="4" text-anchor="middle">CERTCHAIN PRO · BLOCKCHAIN CERTIFICATE</text>
        <line x1="200" y1="175" x2="600" y2="175" stroke="#e2e8f0" stroke-width="1"/>
        <text x="400" y="210" font-size="14" fill="#94a3b8" letter-spacing="2" text-anchor="middle">SERTIFIKAT KELULUSAN</text>
        <text x="400" y="260" font-family="'Times New Roman', serif" font-size="42" font-weight="bold" fill="#0f172a" text-anchor="middle">${data.name}</text>
        <text x="400" y="300" font-size="14" fill="#64748b" text-anchor="middle">telah berhasil menyelesaikan program</text>
        <text x="400" y="340" font-size="24" font-weight="bold" fill="#4f46e5" text-anchor="middle">${data.course}</text>
        <text x="400" y="375" font-size="13" fill="#64748b" text-anchor="middle">yang diselenggarakan oleh <tspan font-weight="bold" fill="#334155">${data.publisher || data.instansi}</tspan></text>
        <line x1="220" y1="400" x2="580" y2="400" stroke="#e2e8f0" stroke-width="1"/>
        <text x="340" y="425" font-size="11" fill="#94a3b8" text-anchor="middle">Tanggal</text>
        <text x="340" y="445" font-size="14" font-weight="bold" fill="#334155" text-anchor="middle">${data.dateValue || data.tgl}</text>
        <text x="460" y="425" font-size="11" fill="#94a3b8" text-anchor="middle">Nilai</text>
        <text x="460" y="445" font-size="14" font-weight="bold" fill="#6366f1" text-anchor="middle">${data.grade || "LULUS"}</text>
        <rect x="60" y="470" width="680" height="40" rx="6" fill="#ffffff"/>
        <text x="80" y="485" font-size="9" fill="#94a3b8" font-family="monospace">SHA-256 / TX HASH:</text>
        <text x="80" y="500" font-size="10" fill="#4f46e5" font-family="monospace">${(data.hash || txHash).substring(0,35)}...</text>
        <text x="720" y="485" font-size="9" fill="#94a3b8" font-family="monospace" text-anchor="end">Block / Status:</text>
        <text x="720" y="500" font-size="10" font-weight="bold" fill="#334155" font-family="monospace" text-anchor="end">#${block.toLocaleString()}</text>
        <rect x="350" y="525" width="100" height="20" rx="10" fill="#d1fae5"/>
        <text x="400" y="539" font-size="10" font-weight="bold" fill="#059669" text-anchor="middle">✓ VERIFIED</text>
    </svg>
    `;
}

function downloadCertificateSVG() {
    if (!window.currentSVGData) return;
    const blob = new Blob([window.currentSVGData], {type: "image/svg+xml;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = window.currentCertFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Alur Verifikasi (Dengan Animasi Jeda)
async function executeVerify() {
    const txInput = document.getElementById('verifyInputHash').value.trim();
    const resultBox = document.getElementById('verifyCertResult');
    const statusBox = document.getElementById('verifyResponseBox');
    
    if (!txInput) return showToast("Masukkan Transaction Hash terlebih dahulu!", "error");

    statusBox.className = "response-status info";
    statusBox.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Memindai jaringan blok...";
    statusBox.style.display = "block";
    resultBox.innerHTML = "";

    setTimeout(async () => {
        try {
            const provider = new ethers.providers.Web3Provider(window.ethereum);
            try {
                const tx = await provider.getTransaction(txInput);
                if (!tx) throw new Error("Not in blockchain");
                const decodedPayload = ethers.utils.toUtf8String(tx.data);
                const dataAsli = JSON.parse(decodedPayload);
                const certID = "CERT-" + (await computeTextHash(decodedPayload)).substring(0,4).toUpperCase();
                tampilkanHasilVerifikasi(dataAsli, txInput, certID, statusBox, resultBox);
            } catch (e) {
                const dummyData = globalCertificates.find(c => c.tx === txInput || c.id === txInput);
                if (dummyData) {
                    const mappedData = { name: dummyData.nama, course: dummyData.kursus, publisher: dummyData.instansi, dateValue: dummyData.tgl, grade: "A", hash: dummyData.tx };
                    tampilkanHasilVerifikasi(mappedData, dummyData.tx, dummyData.id, statusBox, resultBox);
                } else { 
                    throw new Error("Palsu"); 
                }
            }
        } catch (err) {
            statusBox.className = "response-status error";
            statusBox.innerHTML = "<i class='fa-solid fa-triangle-exclamation'></i> Gagal: Bukti transaksi palsu atau tidak ditemukan di jaringan.";
            showToast("Verifikasi gagal! Data tidak ditemukan.", "error");
        }
    }, 800); 
}

function tampilkanHasilVerifikasi(data, txInput, certID, statusBox, resultBox) {
    statusBox.style.display = "none";
    showToast("Verifikasi Berhasil! Sertifikat Asli.", "success");
    const generatedSVG = generateCertificateSVG(data, "Verified", txInput, certID);
    resultBox.innerHTML = `
        <div style="text-align:center;">
            <div style="display: inline-block; background: #d1fae5; color: #059669; font-weight: 700; font-size: 12px; padding: 8px 16px; border-radius: 20px; margin-bottom: 10px;"><i class="fa-solid fa-circle-check"></i> DATA ASLI DITEMUKAN DI BLOCKCHAIN</div>
            <div style="width: 100%; max-width: 600px; margin: 0 auto; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; border-top: 5px solid #6366f1; box-shadow: 0 10px 25px rgba(0,0,0,0.05); background: white; padding: 10px;">
                ${generatedSVG}
            </div>
        </div>
    `;
}

// Render Galeri Warna Warni
function renderGallery() {
    const wrapper = document.getElementById('galleryWrapper');
    document.getElementById('galleryCount').innerText = globalCertificates.length;
    wrapper.innerHTML = "";
    
    const colors = ['#3b82f6', '#8b5cf6', '#10b981', '#f43f5e', '#f59e0b', '#06b6d4'];

    globalCertificates.forEach((item, index) => {
        const cColor = colors[index % colors.length];
        const isPending = item.status === 'pending';
        const topColor = isPending ? '#f59e0b' : cColor;
        
        wrapper.innerHTML += `
            <div class="gallery-card" style="border-top: 5px solid ${topColor};" onclick="openCertModal('${item.id}')">
                <span style="display: inline-block; padding: 4px 10px; border-radius: 12px; font-size: 10px; font-weight: 700; background: ${isPending ? '#fef3c7' : '#d1fae5'}; color: ${isPending ? '#92400e' : '#065f46'}; float: right;">${item.status.toUpperCase()}</span>
                <h4 style="font-size: 16px; margin-top: 10px; color: #0f172a;">${item.kursus}</h4>
                <p style="color:${topColor}; font-weight:700; font-size:14px; margin: 8px 0;">${item.nama}</p>
                <div style="font-size:11px; color:#94a3b8; font-family:monospace;">${item.tx.substring(0, 16)}...</div>
            </div>
        `;
    });
}

// Buka Modal Pop-up Galeri
function openCertModal(certId) {
    const cert = globalCertificates.find(c => c.id === certId);
    if(!cert) return;

    const mockBlock = cert.id === "CERT-001" ? 19482310 : (currentBlockNum || 19671234);
    const mockHash = cert.tx.replace('0x', '').padEnd(64, 'a1b2c3d4e5f6'); 
    
    const svgString = generateCertificateSVG({
        name: cert.nama, course: cert.kursus, publisher: cert.instansi, dateValue: cert.tgl, grade: "A", hash: mockHash
    }, mockBlock, cert.tx, cert.id);
    
    document.getElementById('modalCertSVG').innerHTML = svgString;
    document.getElementById('modalTxHash').innerText = cert.tx;
    document.getElementById('modalShaHash').innerText = mockHash;
    
    window.currentSVGData = svgString;
    window.currentCertFileName = `${cert.id}-${cert.nama.replace(/\s+/g, '_')}.svg`;

    document.getElementById('certModal').classList.add('active');
}

function closeCertModal() {
    document.getElementById('certModal').classList.remove('active');
}

// Grafik SVG S-Curve Real Time
function updateDashboardRealtime() {
    const monthsIndo = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
    const currentMonth = new Date().getMonth(); 
    
    let labelBulan = [];
    let sertifPerBulan = [0, 0, 0, 0, 0, 0]; 

    for (let i = 5; i >= 0; i--) {
        let m = currentMonth - i;
        if (m < 0) m += 12;
        labelBulan.push(monthsIndo[m]);
    }

    globalCertificates.forEach(cert => {
        const certDate = new Date(cert.tgl);
        const mName = monthsIndo[certDate.getMonth()];
        const idx = labelBulan.indexOf(mName);
        if (idx !== -1) {
            sertifPerBulan[idx]++;
        }
    });

    let trenKumulatif = [];
    let totalSementara = 0;
    sertifPerBulan.forEach(jml => {
        totalSementara += (jml === 0 ? 1 : jml); 
        trenKumulatif.push(totalSementara);
    });

    const bulanContainer = document.getElementById('chartMonths');
    if (bulanContainer) {
        bulanContainer.innerHTML = labelBulan.map(b => `<span>${b}</span>`).join('');
    }

    const maxVal = Math.max(...trenKumulatif) + 2; 
    let pathD = `M 0,${130 - ((trenKumulatif[0] / maxVal) * 100)} `;
    
    for (let i = 1; i < trenKumulatif.length; i++) {
        let prevX = (i - 1) * 100;
        let prevY = 130 - ((trenKumulatif[i - 1] / maxVal) * 100);
        let currX = i * 100;
        let currY = 130 - ((trenKumulatif[i] / maxVal) * 100);
        let midX = (prevX + currX) / 2;
        pathD += `C ${midX},${prevY} ${midX},${currY} ${currX},${currY} `;
    }

    const chartLine = document.getElementById('chartLine');
    const chartFill = document.getElementById('chartFill');
    if (chartLine && chartFill) {
        chartLine.setAttribute('d', pathD);
        chartFill.setAttribute('d', `${pathD} L 500 130 L 500 150 L 0 150 Z`);
    }
}