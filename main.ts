import { Plugin, TFile, Notice, WorkspaceLeaf, MarkdownView } from "obsidian";
import { FB2View, FB2_VIEW_TYPE } from "./fb2View";
import { HighlightManager } from "./highlightManager";
import { BookReaderSettings, DEFAULT_SETTINGS, BookReaderSettingTab } from "./settings";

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
			new Notice(
				"Откройте .fb2 файл — он откроется во встроенном ридере. " +
					"Для PDF используйте команду «Создать заметку из выделения»."
			);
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

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}