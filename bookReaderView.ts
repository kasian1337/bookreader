import { TextFileView, WorkspaceLeaf, TFile } from "obsidian";
import type BookReaderPlugin from "./main";
import { fb2ToHtml } from "./fb2View";

export const BOOK_READER_VIEW_TYPE = "book-reader-view";

export class BookReaderView extends TextFileView {
	private plugin: BookReaderPlugin;
	private contentContainer!: HTMLElement;
	private highlightBtn!: HTMLElement;

	constructor(leaf: WorkspaceLeaf, plugin: BookReaderPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return BOOK_READER_VIEW_TYPE;
	}

	getDisplayText(): string {
		return this.file?.basename ?? "Книга";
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
		this.contentEl.addClass("br-book-view");
		this.contentContainer = this.contentEl.createDiv({ cls: "br-book-content" });

		this.highlightBtn = createDiv({ cls: "br-highlight-popup" });
		this.highlightBtn.setText("✎ Выделить и создать заметку");
		this.highlightBtn.style.display = "none";
		document.body.appendChild(this.highlightBtn);

		this.contentContainer.addEventListener("mouseup", () => this.handleSelection());
		this.highlightBtn.addEventListener("mousedown", (e) => {
			e.preventDefault();
			void this.confirmHighlight();
		});

		this.render();
	}

	async onClose() {
		this.highlightBtn.remove();
	}

	private render() {
		if (!this.contentContainer) return;
		this.contentContainer.empty();

		const ext = this.getExtension(this.file?.path ?? "");
		if (ext === "fb2") {
			this.contentContainer.innerHTML = fb2ToHtml(this.data);
		} else {
			const pre = this.contentContainer.createEl("pre");
			pre.setText(this.data || "Содержимое книги не удалось загрузить.");
		}

		if (this.file) {
			this.applyStoredHighlights(this.file);
		}
	}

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

	private getExtension(pathValue: string): string {
		return pathValue.split(".").pop()?.toLowerCase() ?? "";
	}
}
