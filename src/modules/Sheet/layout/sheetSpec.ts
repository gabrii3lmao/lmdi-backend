export interface SheetMetadata {
  title: string;
  className: string;
  date: string;
  code: string;
}

export interface PositionedQuestion {
  questionNumber: number;
  pageIndex: number;
  columnIndex: number;
  rowIndex: number;
}

export interface SheetLayout {
  metadata: SheetMetadata;
  questionsCount: number;
  choicesCount: number;
  columnsCount: number;
  questionsPerColumn: number;
  pagesCount: number;
  questions: PositionedQuestion[];
}
