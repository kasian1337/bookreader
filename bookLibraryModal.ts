import { App, Modal, Setting, TFile, normalizePath } from "obsidian";
import type BookReaderPlugin from "./main";

export class BookLibraryModal extends Modal {
	private plugin: BookReaderPlugin;
	private books: TFile[] = [];

	constructor(app: App, plugin: BookReaderPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl("h2", { text: "Библиотека книг" });

		const folder = this.plugin.settings.booksFolder || "Books";
		const normalizedFolder = normalizePath(folder);
		contentEl.createEl("p", {
			text: `Папка: ${normalizedFolder}`,
		});

		this.books = this.plugin.getBookFiles();
		if (!this.books.length) {
			contentEl.createEl("p", {
				text: "В этой папке нет файлов книг. Поместите .fb2, .txt, .md, .html в указанную папку.",
			});
			return;
		}

		const list = contentEl.createEl("div");
		for (const book of this.books) {
			new Setting(list)
				.setName(book.basename)
				.setDesc(book.path)
				.addButton((button) =>
					button.setButtonText("Открыть").onClick(async () => {
						const file = this.app.vault.getAbstractFileByPath(book.path);
						if (file instanceof TFile) {
							await this.plugin.openBookFile(file);
							this.close();
						}
					})
				);
		}
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}
