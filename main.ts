import { Plugin, TFile, Notice, WorkspaceLeaf, MarkdownView, normalizePath } from "obsidian";
import { FB2View, FB2_VIEW_TYPE } from "./fb2View";
import { HighlightManager } from "./highlightManager";
import { BookReaderSettings, DEFAULT_SETTINGS, BookReaderSettingTab } from "./settings";
import { BookLibraryModal } from "./bookLibraryModal";
import { BOOK_READER_VIEW_TYPE, BookReaderView } from "./bookReaderView";

export default class BookReaderPlugin extends Plugin {
	settings!: BookReaderSettings;
	highlightManager!: HighlightManager;

	async onload() {
		await this.loadSettings();
		this.highlightManager = new HighlightManager(this.app, this.settings, () =>
			this.saveSettings()
		);

		document.documentElement.style.setProperty(
			"--br-highlight-color",
			this.settings.highlightColor
		);

		this.registerView(FB2_VIEW_TYPE, (leaf: WorkspaceLeaf) => new FB2View(leaf, this));
		this.registerExtensions(["fb2"], FB2_VIEW_TYPE);

		this.registerView(BOOK_READER_VIEW_TYPE, (leaf: WorkspaceLeaf) => new BookReaderView(leaf, this));
		this.registerExtensions(["txt", "md", "html", "htm"], BOOK_READER_VIEW_TYPE);

		this.addCommand({
			id: "open-books-folder",
			name: "Открыть книгу из папки с книгами",
			callback: () => new BookLibraryModal(this.app, this).open(),
		});

		this.addCommand({
			id: "create-note-from-selection",
			name: "Создать заметку из выделения",
			callback: () => this.createNoteFromCurrentSelection(),
		});

		this.registerEvent(
			this.app.workspace.on("editor-menu", (menu, editor) => {
				const selection = editor.getSelection();
				if (!selection) return;
				menu.addItem((item) =>
					item
						.setTitle("Book Reader: сохранить как выделение")
						.setIcon("highlighter")
						.onClick(async () => {
							const file = this.app.workspace.getActiveFile();
							if (file) await this.highlightManager.addHighlight(file, selection);
						})
				);
			})
		);

		this.addSettingTab(new BookReaderSettingTab(this.app, this));

		this.addRibbonIcon("book-open", "Book Reader & Highlighter", () => {
			new BookLibraryModal(this.app, this).open();
		});
	}

	onunload() {
		
	}

	private async createNoteFromCurrentSelection() {
		const activeFile = this.app.workspace.getActiveFile();
		const leaf = this.app.workspace.activeLeaf;

		// 1) Markdown
		const mdView = this.app.workspace.getActiveViewOfType(MarkdownView);
		if (mdView) {
			const sel = mdView.editor.getSelection();
			if (sel && activeFile) {
				await this.highlightManager.addHighlight(activeFile, sel);
				return;
			}
		}

		// 2) FB2 view — выделение уже обрабатывается кнопкой в самом view,
		// но команда тоже должна уметь это делать (например, по хоткею)
		const winSel = window.getSelection()?.toString().trim();
		if (winSel && activeFile) {
			await this.highlightManager.addHighlight(activeFile, winSel);
			return;
		}

		const containerEl = (leaf as any)?.view?.containerEl as HTMLElement | undefined;
		const iframe = containerEl?.querySelector("iframe") as HTMLIFrameElement | null;
		if (iframe?.contentWindow) {
			const iframeSel = iframe.contentWindow.getSelection?.()?.toString().trim();
			if (iframeSel && activeFile) {
				const page = this.extractPdfPageNumber(containerEl!);
				await this.highlightManager.addHighlight(
					activeFile,
					iframeSel,
					page ? `стр. ${page}` : undefined
				);
				return;
			}
		}

		new Notice(
			"Не найдено выделение. Выделите текст в книге, PDF или заметке и повторите команду."
		);
	}

	private extractPdfPageNumber(containerEl: HTMLElement): string | null {
		const pageInput = containerEl.querySelector(
			'input[title="Page"], #pageNumber'
		) as HTMLInputElement | null;
		return pageInput?.value ?? null;
	}

	getBookFiles(): TFile[] {
		const folder = normalizePath(this.settings.booksFolder || "Books");
		const supportedExtensions = new Set(["fb2", "txt", "md", "html", "htm"]);

		return this.app.vault
			.getFiles()
			.filter((file) => supportedExtensions.has(file.extension.toLowerCase()))
			.filter((file) => this.isFileInFolder(file.path, folder))
			.sort((a, b) => a.basename.localeCompare(b.basename));
	}

	async openBookFile(file: TFile) {
		const leaf = this.app.workspace.getLeaf("tab");
		await leaf.openFile(file);
	}

	private isFileInFolder(filePath: string, folder: string): boolean {
		if (!folder || folder === "/") return true;
		const normalizedFolder = normalizePath(folder);
		const folderPrefix = normalizedFolder.endsWith("/")
			? normalizedFolder
			: `${normalizedFolder}/`;
		return filePath === normalizedFolder || filePath.startsWith(folderPrefix);
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}