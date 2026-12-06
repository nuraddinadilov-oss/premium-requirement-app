const DocPrinter = {
  _cachedLogoDataUrl: null,

  getCandidateLogoUrls() {
    const relPaths = [
      "assets/icons/premium-logo.png",
      "../assets/icons/premium-logo.png",
      "assets/premium-logo.png",
    ];

    try {
      const loc = window.location;
      const baseDir = loc.pathname.endsWith("/")
        ? `${loc.origin}${loc.pathname}`
        : `${loc.origin}${loc.pathname.replace(/[^/]*$/, "")}`;
      const resolved = relPaths.map((p) => {
        try {
          return new URL(p, baseDir).href;
        } catch (_) {
          return p;
        }
      });
      return [...new Set([...resolved, ...relPaths])];
    } catch (_) {
      return relPaths;
    }
  },

  async getLogoDataUrl() {
    if (this._cachedLogoDataUrl) {
      return this._cachedLogoDataUrl;
    }

    const candidateUrls = this.getCandidateLogoUrls();

    for (const url of candidateUrls) {
      try {
        const response = await fetch(url);
        if (!response.ok && response.status !== 0) continue;
        const blob = await response.blob();
        if (!blob || !blob.type.startsWith("image/")) continue;

        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        if (typeof dataUrl === "string" && dataUrl.startsWith("data:image/")) {
          this._cachedLogoDataUrl = dataUrl;
          return dataUrl;
        }
      } catch (_) {
        // file:// rejimində fetch bloklana bilər
      }
    }

    return "";
  },

  // A4 (mm -> px at 96dpi: 1mm ≈ 3.7795px) əsasında səhifəyə sığan sətir sayını hesablayır
  calculateRowsPerPage(orientation = "portrait", hasExtraApprover = false) {
    const mmToPx = 3.7795;
    const isLandscape = orientation === "landscape";

    // Səhifə ölçüsü və kənar boşluqlar (margin: 7mm 9mm)
    const pageHeightPx = (isLandscape ? 210 : 297) * mmToPx;
    const verticalMarginPx = 7 * 2 * mmToPx;
    const usableHeightPx = pageHeightPx - verticalMarginPx - 4; // 1.5px sərhəd ehtiyatı

    // Sabit blokların təxmini hündürlükləri (px)
    const topBannerPx = isLandscape ? 58 : 64;
    const reqMetaRowPx = 28;
    const tableHeaderPx = 27;
    const footerMatrixPx = hasExtraApprover ? 148 : 136;

    const availableForRowsPx =
      usableHeightPx -
      (topBannerPx + reqMetaRowPx + tableHeaderPx + footerMatrixPx);

    // Faktiki sətir hündürlüyü (height: 21px + border/padding payı)
    const actualRowHeightPx = 22.5;
    const computedRows = Math.floor(availableForRowsPx / actualRowHeightPx);

    return Math.max(6, computedRows);
  },

  async printRequisition(payload) {
    if (!payload) return;

    const orientation =
      payload.orientation === "landscape" ? "landscape" : "portrait";
    const logoDataUrl = await this.getLogoDataUrl();
    const candidateUrls = this.getCandidateLogoUrls();
    const primaryLogoUrl = candidateUrls[0] || "assets/icons/premium-logo.png";
    const fallbackLogoUrl = candidateUrls[1] || "assets/icons/premium-logo.png";

    const escapeHtml = (str = "") =>
      String(str).replace(
        /[&<>"']/g,
        (m) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[m],
      );

    const formatDotDate = (isoStr = "") => {
      const parts = String(isoStr).split("-");
      if (parts.length === 3) {
        return `${parts[2]}.${parts[1]}.${parts[0]}`;
      }
      return String(isoStr).replace(/,/g, ".");
    };

    const resolveExtraApprover = (positionStr = "") => {
      const normalized = String(positionStr).trim().toLowerCase();
      if (normalized.includes("sətəm")) {
        return {
          hasExtra: true,
          headerHtml: `
                        <div class="f-bold">Razılaşdırıldı</div>
                        <div class="f-bold">Sətəm şöbəsinin</div>
                        <div class="f-bold">direktoru:</div>
                    `,
          nameHtml: '<div class="f-bold">Nəsirov Sabir</div>',
        };
      }
      if (normalized.includes("mexanik")) {
        return {
          hasExtra: true,
          headerHtml: `
                        <div class="f-bold">Razılaşdırıldı</div>
                        <div class="f-bold">Nəqliyyat Dep.</div>
                        <div class="f-bold">direktoru:</div>
                    `,
          nameHtml: '<div class="f-bold">Rəhimov Səməd</div>',
        };
      }
      return {
        hasExtra: false,
        headerHtml: "",
        nameHtml: "",
      };
    };

    const renderMaterialRows = (itemsList, startNumber, rowCount) =>
      Array.from({ length: rowCount }, (_, idx) => {
        const item = itemsList[idx];
        const rowNumber = startNumber + idx;
        if (!item) {
          return `
                        <tr class="mat-row">
                            <td class="c-num">${rowNumber}</td>
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                        </tr>
                    `;
        }

        return `
                    <tr class="mat-row">
                        <td class="c-num">${rowNumber}</td>
                        <td class="c-mid">${escapeHtml(item.name || "")}</td>
                        <td class="c-mid">${escapeHtml(item.unit || "")}</td>
                        <td class="c-mid">${escapeHtml(item.qty || "")}</td>
                        <td class="c-mid">${escapeHtml(item.stockSummary || item.stock || "")}</td>
                        <td class="c-mid">${escapeHtml(item.note || "")}</td>
                    </tr>
                `;
      }).join("");

    const finalImgSrc = logoDataUrl || primaryLogoUrl;

    const renderHeaderAndMeta = () => `
            <table class="grid-table top-banner-table">
                <tr>
                    <td class="logo-box-cell">
                        <div class="logo-inner">
                            <img
                                src="${escapeHtml(finalImgSrc)}"
                                data-fallback-src="${escapeHtml(fallbackLogoUrl)}"
                                alt="PREMIUM MINING"
                                class="logo-img"
                                onerror="
                                    if (!this.dataset.retried && this.dataset.fallbackSrc && this.src !== this.dataset.fallbackSrc) {
                                        this.dataset.retried = '1';
                                        this.src = this.dataset.fallbackSrc;
                                    } else {
                                        this.style.display = 'none';
                                        if (this.nextElementSibling) this.nextElementSibling.style.display = 'flex';
                                    }
                                "
                            >
                            <div class="logo-fallback" style="display:none;">
                                <span class="logo-main">PREMIUM</span>
                                <span class="logo-sub">MINING</span>
                            </div>
                        </div>
                    </td>
                    <td class="doc-center-title">T Ə L Ə B N A M Ə</td>
                    <td class="doc-meta-right">
                        <table class="meta-mini-table">
                            <tr>
                                <td class="meta-mini-label">Sənəd №:</td>
                                <td class="meta-mini-val">TCZ-F-008</td>
                            </tr>
                            <tr>
                                <td class="meta-mini-label">Hazırlanma tarixi:</td>
                                <td class="meta-mini-val">18.02.2022</td>
                            </tr>
                            <tr>
                                <td class="meta-mini-label">Təftiş № :</td>
                                <td class="meta-mini-val">04</td>
                            </tr>
                            <tr>
                                <td class="meta-mini-label">Təftiş Tarixi:</td>
                                <td class="meta-mini-val">07.01.2024</td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>

            <table class="grid-table req-no-date-table">
                <tr>
                    <td class="req-no-lbl">Tələbnamə nömrəsi</td>
                    <td class="req-no-val">№ ${escapeHtml(payload.code || "")}</td>
                    <td class="req-dt-lbl">Tələbnamə tarixi</td>
                    <td class="req-dt-val">${escapeHtml(formatDotDate(payload.date))}</td>
                </tr>
            </table>
        `;

    const renderMaterialsTable = (rowsHtml) => `
            <table class="grid-table items-table">
                <thead>
                    <tr>
                        <th class="c-num">S/S</th>
                        <th style="width: 31%;">Tələb olunan materialın adi</th>
                        <th style="width: 11%;">Vahid</th>
                        <th style="width: 11%;">Miqdar</th>
                        <th style="width: 17%;">Anbar Qalığı</th>
                        <th style="width: 24%;">Qeyd</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
            </table>
        `;

    const requesterRole = escapeHtml(payload.requesterPosition || "");
    const requesterName = escapeHtml(payload.requesterName || "");
    const extraApprover = resolveExtraApprover(payload.requesterPosition || "");

    const isUrgent = Boolean(payload.isUrgent);
    const execValueText = isUrgent
      ? "Təcili"
      : `${escapeHtml(String(payload.executionDays ?? 7))} gün`;

    const renderFooterMatrix = () => `
            <table class="footer-matrix">
                <tr>
                    <td class="f-col-1">
                        <div class="f-bold">Tələb edən</div>
                        <div class="f-bold">${requesterRole}${requesterRole ? ":" : ""}</div>
                    </td>
                    <td class="f-col-2">${extraApprover.headerHtml}</td>
                    <td class="f-col-3">
                        <div class="f-bold">Razılaşdırıldı</div>
                        <div>Direktor</div>
                        <div>müavini:</div>
                    </td>
                    <td class="f-col-4 f-center">
                        <div class="f-underline">Təhvil verən</div>
                        <div class="f-bold">Anbar müdiri:</div>
                    </td>
                    <td class="f-col-5 f-center">
                        <div class="f-bold">Razılaşdırıldı</div>
                        <div class="f-bold">Ümumi İşlər üzrə</div>
                        <div class="f-bold">Direktor müavini:</div>
                    </td>
                </tr>
                <tr class="f-name-row">
                    <td class="f-col-1 f-bold">${requesterName}</td>
                    <td class="f-col-2">${extraApprover.nameHtml}</td>
                    <td class="f-col-3">Eyvazov Vəfa</td>
                    <td class="f-col-4 f-center f-bold">Ədilov Nurəddin</td>
                    <td class="f-col-5 f-center f-bold">Cahid Quliyev</td>
                </tr>
                <tr class="f-sign-row">
                    <td class="f-col-1"></td>
                    <td class="f-col-2"></td>
                    <td class="f-col-3"></td>
                    <td class="f-col-4"></td>
                    <td class="f-col-5"></td>
                </tr>
                <tr class="f-bottom-row">
                    <td class="f-col-1">
                        <div class="f-underline">Təsdiq etdi</div>
                        <div class="f-bold">Direktor: Xəyyam Osmanov</div>
                    </td>
                    <td class="f-col-2"></td>
                    <td class="f-col-3"></td>
                    <td class="f-col-4 f-center f-bold">İcra Müddəti</td>
                    <td class="f-col-5 exec-value-cell ${isUrgent ? "urgent" : ""}">${execValueText}</td>
                </tr>
            </table>
        `;

    const rowsPerPage = this.calculateRowsPerPage(
      orientation,
      extraApprover.hasExtra,
    );
    const materials = Array.isArray(payload.materials) ? payload.materials : [];

    // Material sayına görə lazım olan səhifə sayını dinamik müəyyənləşdiririk (ən azı 1 səhifə)
    const totalPages = Math.max(1, Math.ceil(materials.length / rowsPerPage));

    const pagesHtml = Array.from({ length: totalPages }, (_, pageIdx) => {
      const startIndex = pageIdx * rowsPerPage;
      const pageSlice = materials.slice(startIndex, startIndex + rowsPerPage);
      const rowsHtml = renderMaterialRows(
        pageSlice,
        startIndex + 1,
        rowsPerPage,
      );
      const pageBreakClass = pageIdx > 0 ? "page-break" : "";

      return `
                <div class="form-page ${pageBreakClass}">
                    ${renderHeaderAndMeta()}
                    ${renderMaterialsTable(rowsHtml)}
                    ${renderFooterMatrix()}
                </div>
            `;
    }).join("");

    const commentsHtml =
      Array.isArray(payload.comments) && payload.comments.length
        ? `
                <div class="extra-section">
                    <div class="extra-heading">Şərhlər</div>
                    ${payload.comments
                      .map(
                        (c) => `
                        <div class="extra-row">
                            <strong>${escapeHtml(c.authorName)}</strong> (${escapeHtml(c.authorPosition)}) [${escapeHtml(c.createdAtLabel)}]: ${escapeHtml(c.text)}
                        </div>
                    `,
                      )
                      .join("")}
                </div>
            `
        : "";

    const imagesHtml =
      Array.isArray(payload.images) && payload.images.length
        ? `
                <div class="extra-section">
                    <div class="extra-heading">Əlavə edilmiş şəkillər (${payload.images.length})</div>
                    <div class="extra-photo-grid">
                        ${payload.images
                          .map(
                            (img) => `
                            <div class="extra-photo-frame">
                                <img src="${img.dataUrl}" alt="${escapeHtml(img.name || "Şəkil")}">
                            </div>
                        `,
                          )
                          .join("")}
                    </div>
                </div>
            `
        : "";

    const docHtml = `
<!DOCTYPE html>
<html lang="az">
<head>
    <meta charset="UTF-8">
    <title>TƏLƏBNAMƏ № ${escapeHtml(payload.code || "")}</title>
    <style>
        @page {
            size: A4 ${orientation};
            margin: 7mm 9mm;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        body {
            font-family: "Times New Roman", Times, serif;
            font-size: 10.5px;
            line-height: 1.25;
            color: #000000;
            background: #ffffff;
        }

        .form-page {
            width: 100%;
            border: 1.5px solid #000000;
            page-break-inside: avoid;
            break-inside: avoid;
        }

        .page-break {
            page-break-before: always;
            break-before: page;
            margin-top: 12px;
        }

        table.grid-table {
            width: 100%;
            border-collapse: collapse;
        }

        .top-banner-table td {
            border: 1px solid #000000;
            vertical-align: middle;
        }

        .logo-box-cell {
            width: 18%;
            padding: 4px 6px;
            text-align: center;
        }

        .logo-inner {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            height: 54px;
        }

        .logo-img {
            max-width: 100%;
            max-height: 52px;
            width: auto;
            height: auto;
            object-fit: contain;
            display: block;
            background: transparent;
        }

        .logo-fallback {
            display: flex;
            flex-direction: column;
            line-height: 1.05;
            font-family: Arial, sans-serif;
            text-align: left;
        }

        .logo-main {
            font-size: 12.5px;
            font-weight: 800;
        }

        .logo-sub {
            font-size: 9px;
            font-weight: 700;
            letter-spacing: 0.08em;
        }

        .doc-center-title {
            width: 54%;
            text-align: center;
            font-size: 17px;
            font-weight: 700;
            letter-spacing: 0.22em;
            padding: 6px;
        }

        .doc-meta-right {
            width: 28%;
            padding: 0 !important;
        }

        .meta-mini-table {
            width: 100%;
            border-collapse: collapse;
        }

        .meta-mini-table td {
            border: none;
            border-bottom: 1px solid #000000;
            padding: 2.5px 6px;
            font-size: 9px;
        }

        .meta-mini-table tr:last-child td {
            border-bottom: none;
        }

        .meta-mini-label {
            width: 52%;
            border-right: 1px solid #000000 !important;
        }

        .meta-mini-val {
            width: 48%;
            font-weight: 700;
        }

        .req-no-date-table td {
            border: 1px solid #000000;
            padding: 5px 8px;
            font-size: 10.5px;
            vertical-align: middle;
        }

        .req-no-lbl {
            width: 18%;
            text-align: center;
            font-weight: 700;
        }

        .req-no-val {
            width: 46%;
            text-align: center;
            font-weight: 700;
        }

        .req-dt-lbl {
            width: 14%;
            text-align: center;
            font-weight: 700;
        }

        .req-dt-val {
            width: 22%;
            text-align: center;
            font-weight: 700;
        }

        .items-table th,
        .items-table td {
            border: 1px solid #000000;
            padding: 4.5px 6px;
            font-size: 10.5px;
            height: 21px;
        }

        .items-table th {
            text-align: center;
            font-weight: 700;
            padding: 5px 6px;
            font-size: 10.5px;
        }

        .c-num {
            width: 44px;
            text-align: center;
            font-weight: 700;
        }

        .c-mid {
            text-align: center;
        }

        .footer-matrix {
            width: 100%;
            border-collapse: collapse;
        }

        .footer-matrix td {
            border: 1px solid #000000;
            padding: 4px 6px;
            vertical-align: top;
            font-size: 10px;
        }

        .f-col-1 { width: 18%; }
        .f-col-2 { width: 16%; }
        .f-col-3 { width: 17%; }
        .f-col-4 { width: 22%; }
        .f-col-5 { width: 27%; }

        .f-bold { font-weight: 700; }
        .f-underline { text-decoration: underline; font-weight: 700; }
        .f-center { text-align: center; }

        .f-name-row td {
            height: 24px;
            vertical-align: middle;
        }

        .f-sign-row td {
            height: 36px;
            vertical-align: middle;
        }

        .f-bottom-row td {
            height: 36px;
            vertical-align: middle;
        }

        .exec-value-cell {
            text-align: center;
            font-weight: 700;
            font-size: 11px;
        }

        .exec-value-cell.urgent {
            background-color: #dc2626;
            color: #ffffff;
        }

        .extra-section {
            margin-top: 10px;
            border: 1px solid #000000;
            padding: 7px 9px;
            page-break-inside: avoid;
            font-family: Arial, sans-serif;
        }

        .extra-heading {
            font-weight: 700;
            font-size: 10.5px;
            margin-bottom: 5px;
        }

        .extra-row {
            font-size: 10px;
            margin-bottom: 3px;
        }

        .extra-photo-grid {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
        }

        .extra-photo-frame {
            width: 140px;
            height: 95px;
            border: 1px solid #000000;
            overflow: hidden;
        }

        .extra-photo-frame img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }

        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }

            .page-break {
                margin-top: 0;
            }
        }
    </style>
</head>
<body>
    ${pagesHtml}
    ${commentsHtml}
    ${imagesHtml}

    <script>
        window.onload = function () {
            const imgs = Array.from(document.querySelectorAll('img')).filter(
                (img) => img.offsetParent !== null
            );
            const pending = imgs.filter((img) => !img.complete);
            const triggerPrint = function () {
                setTimeout(function () {
                    window.print();
                }, 150);
            };

            if (!pending.length) {
                triggerPrint();
                return;
            }

            let done = 0;
            const onSettled = function () {
                done += 1;
                if (done >= pending.length) {
                    triggerPrint();
                }
            };

            pending.forEach((img) => {
                img.addEventListener('load', onSettled, { once: true });
                img.addEventListener('error', onSettled, { once: true });
            });
        };
    <\/script>
</body>
</html>
        `;

    const win = window.open("", "_blank", "width=980,height=740");
    if (!win) return;
    win.document.open();
    win.document.write(docHtml);
    win.document.close();
  },
};
