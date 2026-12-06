const DocExporter = {
  exportToCsv(payload) {
    if (!payload) return;

    const escapeCsvCell = (val) => {
      const text = String(val ?? "").replace(/"/g, '""');
      return `"${text}"`;
    };

    const executionLabel = payload.isUrgent
      ? "Təcili"
      : `${payload.executionDays ?? 7} gün`;

    const lines = [
      [
        "Tələb №",
        payload.code,
        "Tarix",
        payload.date,
        "İcra müddəti",
        executionLabel,
      ],
      [
        "Tələb edən",
        payload.requesterName,
        "Vəzifə",
        payload.requesterPosition,
        "Departament",
        payload.requesterDepartment,
      ],
      [],
      [
        "S/S",
        "Tələb olunan materialın adı",
        "Vahid",
        "Miqdar",
        "Anbar qalığı",
        "Qeyd",
      ],
    ];

    (payload.materials || []).forEach((item, index) => {
      lines.push([
        index + 1,
        item.name,
        item.unit,
        item.qty,
        item.stockSummary || item.stock || "0",
        item.note || "",
      ]);
    });

    if (payload.comments && payload.comments.length) {
      lines.push([]);
      lines.push(["Şərh müəllifi", "Vəzifə", "Tarix/Saat", "Şərh mətni"]);
      payload.comments.forEach((c) => {
        lines.push([c.authorName, c.authorPosition, c.createdAtLabel, c.text]);
      });
    }

    const csvContent =
      "\uFEFF" +
      lines.map((row) => row.map(escapeCsvCell).join(";")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `telebname-${payload.code || "yeni"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
};
