document.addEventListener('DOMContentLoaded', () => {
    // Background Music Setup
    const bgMusic = document.getElementById('bgMusic');
    if (bgMusic) {
        bgMusic.volume = 0.5; // Set volume to 50%
        bgMusic.play().catch(error => {
            // Autoplay blocked, wait for user interaction
            const startAudio = () => {
                bgMusic.play();
                document.removeEventListener('click', startAudio);
                document.removeEventListener('keydown', startAudio);
            };
            document.addEventListener('click', startAudio);
            document.addEventListener('keydown', startAudio);
        });
    }

    // Configure PDF.js worker
    if (window.pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const uploadBtn = document.getElementById('uploadBtn');
    const fileList = document.getElementById('fileList');

    const validExtensions = ['.pdf', '.ppt', '.pptx', '.doc', '.docx', '.hwp', '.hwpx', '.jpg', '.jpeg', '.png', '.webp'];

    // --- Upload Button Handlers ---
    uploadBtn.addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
        fileInput.value = ''; // Reset
    });

    // --- Drag & Drop Handlers ---
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, highlight, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, unhighlight, false);
    });

    function highlight() {
        dropZone.classList.add('dragover');
    }

    function unhighlight() {
        dropZone.classList.remove('dragover');
    }

    dropZone.addEventListener('drop', handleDrop, false);

    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    }

    // --- File Processing ---
    function handleFiles(files) {
        Array.from(files).forEach(file => {
            const ext = getExtension(file.name);
            
            // 1. HWP/HWPX Handling
            if (ext === 'hwp' || ext === 'hwpx') {
                alert(`HWP/HWPX file detected: ${file.name}\nPlease convert it to PDF or Word first and re-upload!`);
                return; // Stop processing
            }

            if (isValidFile(file.name)) {
                createFileItem(file);
            } else {
                alert(`Unsupported file type: ${file.name}\nPlease upload supported documents or images.`);
            }
        });
    }

    function getExtension(filename) {
        return filename.slice((filename.lastIndexOf(".") - 1 >>> 0) + 2).toLowerCase();
    }

    function isValidFile(filename) {
        return validExtensions.includes('.' + getExtension(filename));
    }

    function getFileIcon(ext) {
        switch (ext) {
            case 'pdf': return '<i class="fa-solid fa-file-pdf" style="color: #e2574c;"></i>';
            case 'ppt':
            case 'pptx': return '<i class="fa-solid fa-file-powerpoint" style="color: #d35230;"></i>';
            case 'doc':
            case 'docx': return '<i class="fa-solid fa-file-word" style="color: #2b579a;"></i>';
            case 'jpg':
            case 'jpeg':
            case 'png':
            case 'webp': return '<i class="fa-solid fa-image" style="color: #2ecc71;"></i>';
            default: return '<i class="fa-solid fa-file" style="color: var(--text-muted);"></i>';
        }
    }

    function createFileItem(file) {
        const li = document.createElement('li');
        li.className = 'file-item';
        
        const ext = getExtension(file.name);
        const iconHtml = getFileIcon(ext);
        const smashedFileName = `smashed_${file.name}`;

        li.innerHTML = `
            <div class="file-icon">${iconHtml}</div>
            <div class="file-info">
                <div class="file-name" title="${file.name}">${file.name}</div>
                <div class="progress-container">
                    <div class="progress-bar"></div>
                </div>
                <div class="status-text">PREPARING... 0%</div>
            </div>
            <button class="download-btn">DOWNLOAD</button>
        `;

        fileList.appendChild(li);

        const progressBar = li.querySelector('.progress-bar');
        const statusText = li.querySelector('.status-text');
        const downloadBtn = li.querySelector('.download-btn');

        // Choose processing method based on file type
        let processedBlob = null;

        const onComplete = (blob, finalName) => {
            processedBlob = blob || new Blob([file], { type: file.type });
            li.style.borderLeftColor = 'var(--primary-red)';
            progressBar.style.width = '100%';
            statusText.innerText = 'SMASHED! 100%';
            statusText.style.color = 'var(--primary-red)';
            downloadBtn.classList.add('active');
            
            downloadBtn.addEventListener('click', () => {
                const url = URL.createObjectURL(processedBlob);
                const a = document.createElement('a');
                a.href = url;
                a.download = finalName || smashedFileName;
                document.body.appendChild(a);
                a.click();
                setTimeout(() => {
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                }, 100);
            });
        };

        const updateProgress = (percent, text = 'SMASHING...') => {
            progressBar.style.width = `${percent}%`;
            statusText.innerText = `${text} ${Math.floor(percent)}%`;
        };

        if (ext === 'pdf') {
            processPDF(file, updateProgress).then(blob => onComplete(blob)).catch(err => {
                statusText.innerText = 'ERROR!';
                statusText.style.color = 'red';
                console.error(err);
            });
        } else if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
            processImage(file, updateProgress).then(blob => onComplete(blob)).catch(err => {
                statusText.innerText = 'ERROR!';
                statusText.style.color = 'red';
                console.error(err);
            });
        } else {
            // Simulated for PPT, DOC
            simulateProcessing(updateProgress, () => onComplete(null));
        }
    }

    // --- Real Image Processing ---
    function processImage(file, onProgress) {
        return new Promise((resolve, reject) => {
            onProgress(10, 'READING IMAGE...');
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    onProgress(50, 'COMPRESSING...');
                    const canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    
                    // Compress using low quality JPEG
                    canvas.toBlob((blob) => {
                        onProgress(100, 'DONE');
                        resolve(blob);
                    }, 'image/jpeg', 0.5); 
                };
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // --- Real PDF Processing (Scan Effect) ---
    async function processPDF(file, onProgress) {
        if (!window.pdfjsLib || !window.jspdf) {
            throw new Error("PDF libraries not loaded");
        }

        onProgress(5, 'LOADING PDF...');
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        const totalPages = pdf.numPages;
        
        const { jsPDF } = window.jspdf;
        const newPdf = new jsPDF('p', 'pt', 'a4');

        for (let i = 1; i <= totalPages; i++) {
            onProgress(10 + (i / totalPages) * 80, `SCANNING PAGE ${i}/${totalPages}...`);
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 0.8 }); // Lower scale to aggressively reduce resolution

            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            await page.render({ canvasContext: ctx, viewport: viewport }).promise;

            // Compress to JPEG with very low quality to force size reduction
            const imgData = canvas.toDataURL('image/jpeg', 0.2); 

            // Add to new PDF
            const pdfWidth = newPdf.internal.pageSize.getWidth();
            const pdfHeight = newPdf.internal.pageSize.getHeight();
            
            // Calculate ratio to fit A4
            const ratio = Math.min(pdfWidth / canvas.width, pdfHeight / canvas.height);
            const imgX = (pdfWidth - canvas.width * ratio) / 2;
            const imgY = 0;

            if (i > 1) newPdf.addPage();
            newPdf.addImage(imgData, 'JPEG', imgX, imgY, canvas.width * ratio, canvas.height * ratio);
        }

        onProgress(95, 'BINDING PDF...');
        const pdfBlob = newPdf.output('blob');
        onProgress(100, 'DONE');
        return pdfBlob;
    }

    // --- Simulated Processing ---
    function simulateProcessing(onProgress, onComplete) {
        let progress = 0;
        const duration = Math.random() * 2000 + 1000;
        const intervalTime = 50;
        const increment = 100 / (duration / intervalTime);

        const interval = setInterval(() => {
            progress += increment;
            if (progress >= 100) {
                clearInterval(interval);
                onProgress(100, 'SMASHED!');
                onComplete();
            } else {
                onProgress(progress, 'SMASHING...');
            }
        }, intervalTime);
    }
});
