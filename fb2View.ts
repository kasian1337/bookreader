import { TextFileView, WorkspaceLeaf, TFile } from "obsidian";
import type BookReaderPlugin from "./main";

export const FB2_VIEW_TYPE = "fb2-book-view";

export function fb2ToHtml(xmlText: string): string {
	const parser = new DOMParser();
	const doc = parser.parseFromString(xmlText, "application/xml");

	const parserError = doc.querySelector("parsererror");
	if (parserError) {
		return `<p style="color:var(--text-error)">Не удалось разобрать FB2: файл повреждён или это не валидный XML.</p>`;
	}

	const bodies = Array.from(doc.getElementsByTagName("body")).filter(
		(b) => b.getAttribute("name") !== "notes" // пропускаем блок сносок
	);

	const walk = (node: Element): string => {
		let out = "";
		for (const child of Array.from(node.children)) {
			const tag = child.tagName.toLowerCase();
			switch (tag) {
				case "title":
					out += `<h2 class="br-title">${walk(child)}</h2>`;
					break;
				case "subtitle":
					out += `<h3 class="br-subtitle">${walk(child)}</h3>`;
					break;
				case "section":
					out += `<div class="br-section">${walk(child)}</div>`;
					break;
				case "p":
					out += `<p>${child.textContent ?? ""}</p>`;
					break;
				case "empty-line":
					out += `<br/>`;
					break;
				case "epigraph":
					out += `<blockquote class="br-epigraph">${walk(child)}</blockquote>`;
					break;
				case "cite":
					out += `<blockquote>${walk(child)}</blockquote>`;
					break;
				case "poem":
					out += `<div class="br-poem">${walk(child)}</div>`;
					break;
				case "stanza":
					out += `<p class="br-stanza">${Array.from(child.children)
						.map((l) => l.textContent)
						.join("<br/>")}</p>`;
					break;
				default:
					out += walk(child);
			}
		}
		return out;
	};

	let html = "";
	for (const body of bodies) {
		html += walk(body);
	}
	return html || "<p>Не удалось найти текст книги внутри &lt;body&gt;.</p>";
}

export class FB2View extends TextFileView {
	private plugin: BookReaderPlugin;
	private contentContainer!: HTMLElement;
	private highlightBtn!: HTMLElement;

	constructor(leaf: WorkspaceLeaf, plugin: BookReaderPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return FB2_VIEW_TYPE;
	}

	getDisplayText(): string {
		return this.file?.basename ?? "FB2 книга";
	}

	getIcon(): string {
		return "book-open";
	}

	getViewData(): string {
		return this.data;
	}

	setViewData(data: string, clear: boolean): void {
		this.data = data;
		this.render();
	}

	clear(): void {
		this.contentEl.empty();
	}

	async onOpen() {
		this.contentEl.addClass("br-fb2-view");
		this.contentContainer = this.contentEl.createDiv({ cls: "br-fb2-content" });

		this.highlightBtn = createDiv({ cls: "br-highlight-popup" });
		this.highlightBtn.setText("✎ Выделить и создать заметку");
		this.highlightBtn.style.display = "none";
		document.body.appendChild(this.highlightBtn);

		this.contentContainer.addEventListener("mouseup", () => this.handleSelection());
		this.highlightBtn.addEventListener("mousedown", (e) => {
			e.preventDefault();
			this.confirmHighlight();
		});
	}

	async onClose() {
		this.highlightBtn.remove();
	}

	private render() {
		this.contentContainer.empty();
		this.contentContainer.innerHTML = fb2ToHtml(this.data);
		if (this.file) {
			this.applyStoredHighlights(this.file);
		}
	}

	/** Best-effort: заново находит сохранённый текст выделений и оборачивает в <mark> */
	private applyStoredHighlights(file: TFile) {
		const highlights = this.plugin.highlightManager.getHighlightsForFile(file.path);
		if (!highlights.length) return;

		for (const h of highlights) {
			this.wrapTextOccurrence(this.contentContainer, h.text);
		}
	}

	private wrapTextOccurrence(root: HTMLElement, needle: string) {
		if (!needle) return;
		const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		let node: Node | null;
		while ((node = walker.nextNode())) {
			const text = node.textContent ?? "";
			const idx = text.indexOf(needle);
			if (idx === -1) continue;

			const range = document.createRange();
			range.setStart(node, idx);
			range.setEnd(node, idx + needle.length);

			const mark = document.createElement("mark");
			mark.className = "br-highlight";
			try {
				range.surroundContents(mark);
			} catch {
			}
			break;
		}
	}

	private pendingSelectionText = "";

	private handleSelection() {
		const sel = window.getSelection();
		const text = sel?.toString().trim() ?? "";
		if (!text || !sel || sel.rangeCount === 0) {
			this.highlightBtn.style.display = "none";
			return;
		}
		this.pendingSelectionText = text;
		const rect = sel.getRangeAt(0).getBoundingClientRect();
		this.highlightBtn.style.left = `${rect.left + rect.width / 2}px`;
		this.highlightBtn.style.top = `${rect.top - 36 + window.scrollY}px`;
		this.highlightBtn.style.display = "block";
	}

	private async confirmHighlight() {
		if (!this.file || !this.pendingSelectionText) return;
		const text = this.pendingSelectionText;
		this.highlightBtn.style.display = "none";
		window.getSelection()?.removeAllRanges();

		await this.plugin.highlightManager.addHighlight(this.file, text);
		this.wrapTextOccurrence(this.contentContainer, text);
	}
}