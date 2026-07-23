import { App, TFile, normalizePath, Notice, moment } from "obsidian";
import type { BookReaderSettings } from "./settings";

export interface StoredHighlight {
	text: string;
	comment?: string;
	createdAt: string;
	location?: string;
}

export class HighlightManager {
	constructor(
		private app: App,
		private settings: BookReaderSettings,
		private saveSettings: () => Promise<void>
	) {}

	getHighlightsForFile(filePath: string): StoredHighlight[] {
		return this.settings.highlights[filePath] ?? [];
	}

	async addHighlight(
		sourceFile: TFile,
		text: string,
		location?: string
	): Promise<StoredHighlight> {
		const entry: StoredHighlight = {
			text: text.trim(),
			createdAt: moment().toISOString(),
			location,
		};

		const list = this.settings.highlights[sourceFile.path] ?? [];
		list.push(entry);
		this.settings.highlights[sourceFile.path] = list;
		await this.saveSettings();

		await this.appendToNoteFile(sourceFile, entry);
		return entry;
	}

	private async appendToNoteFile(sourceFile: TFile, entry: StoredHighlight) {
		const folder = normalizePath(this.settings.notesFolder || "Book Notes");
		if (!(await this.app.vault.adapter.exists(folder))) {
			await this.app.vault.createFolder(folder).catch(() => {});
		}

		const noteName = `${sourceFile.basename} — выделения.md`;
		const notePath = normalizePath(`${folder}/${noteName}`);

		const block =
			`\n> [!quote] ${entry.location ? entry.location + " — " : ""}${moment(
				entry.createdAt
			).format("YYYY-MM-DD HH:mm")}\n` +
			`> ${entry.text.replace(/\n/g, "\n> ")}\n\n` +
			`**Моя заметка:** \n\n---\n`;

		let file = this.app.vault.getAbstractFileByPath(notePath) as TFile | null;
		if (!file) {
			const header = `# Выделения из книги [[${sourceFile.basename}]]\n\n`;
			file = await this.app.vault.create(notePath, header + block);
		} else {
			await this.app.vault.append(file, block);
		}

		new Notice(`Выделение сохранено в «${noteName}»`);
	}
}
