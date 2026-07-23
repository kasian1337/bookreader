import { ItemView, WorkspaceLeaf } from "obsidian";
import { fb2ToHtml } from "./fb2View";

export const BOOK_READER_VIEW_TYPE = "book-reader-view";

export class BookReaderView extends ItemView {
	private contentContainer!: HTMLElement;
	private currentPath = "";
	private currentData = "";

	constructor(leaf: WorkspaceLeaf) {
		super(leaf);
	}

	getViewType(): string {
		return BOOK_READER_VIEW_TYPE;
	}

	getDisplayText(): string {
		return this.currentPath ? this.currentPath.split(/[\\/]/).pop() ?? "Книга" : "Книга";
	}

	getIcon(): string {
		return "book-open";
	}

	async onOpen() {
		this.contentEl.empty();
		this.contentEl.addClass("br-book-view");
		this.contentContainer = this.contentEl.createDiv({ cls: "br-book-content" });
		this.render();
	}

	async onClose() {
		this.contentEl.empty();
	}

	setBook(path: string, data: string) {
		this.currentPath = path;
		this.currentData = data;
		this.render();
	}

	private render() {
		if (!this.contentContainer) return;
		this.contentContainer.empty();

		const ext = this.getExtension(this.currentPath);
		if (ext === "fb2") {
			this.contentContainer.innerHTML = fb2ToHtml(this.currentData);
			return;
		}

		const pre = this.contentContainer.createEl("pre");
		pre.setText(this.currentData || "Содержимое книги не удалось загрузить.");
	}

	private getExtension(pathValue: string): string {
		return pathValue.split(".").pop()?.toLowerCase() ?? "";
	}
}
