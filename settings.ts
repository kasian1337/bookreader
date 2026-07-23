import { App, PluginSettingTab, Setting } from "obsidian";
import type BookReaderPlugin from "./main";
import type { StoredHighlight } from "./highlightManager";

export interface BookReaderSettings {
	notesFolder: string;
	booksFolder: string;
	highlightColor: string;
	// путь к книге -> список выделений (координаты хранятся как обычный текст,
	// поэтому позиционирование при повторном открытии — best effort по поиску подстроки)
	highlights: Record<string, StoredHighlight[]>;
}

export const DEFAULT_SETTINGS: BookReaderSettings = {
	notesFolder: "Book Notes",
	booksFolder: "Books",
	highlightColor: "#ffd54f",
	highlights: {},
};

export class BookReaderSettingTab extends PluginSettingTab {
	plugin: BookReaderPlugin;

	constructor(app: App, plugin: BookReaderPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl("h2", { text: "Book Reader & Highlighter" });

		new Setting(containerEl)
			.setName("Папка для заметок с выделениями")
			.setDesc("Сюда будут сохраняться файлы «<Книга> — выделения.md»")
			.addText((text) =>
				text
					.setPlaceholder("Book Notes")
					.setValue(this.plugin.settings.notesFolder)
					.onChange(async (value) => {
						this.plugin.settings.notesFolder = value || "Book Notes";
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Папка с книгами")
			.setDesc("Укажите папку внутри vault, например Books. Оттуда плагин покажет доступные книги и откроет их в Obsidian.")
			.addText((text) =>
				text
					.setPlaceholder("Books")
					.setValue(this.plugin.settings.booksFolder)
					.onChange(async (value) => {
						this.plugin.settings.booksFolder = value || "Books";
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Цвет выделения")
			.setDesc("Цвет подсветки текста в режиме чтения FB2")
			.addColorPicker((cp) =>
				cp.setValue(this.plugin.settings.highlightColor).onChange(async (value) => {
					this.plugin.settings.highlightColor = value;
					document.documentElement.style.setProperty("--br-highlight-color", value);
					await this.plugin.saveSettings();
				})
			);

		containerEl.createEl("h3", { text: "О поддержке форматов" });
		containerEl.createEl("p", {
			text:
				"FB2 открывается встроенным ридером этого плагина. PDF открывается стандартным " +
				"просмотрщиком Obsidian — выделение и создание заметки работают через команду " +
				"«Book Reader: создать заметку из выделения» (назначьте себе хоткей в настройках Obsidian). " +
				"EPUB требует распаковки zip и в этой версии не включён — см. README для расширения.",
		});
	}
}
