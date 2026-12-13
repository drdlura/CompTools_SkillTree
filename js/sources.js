// Bibliography for the skill tree. Every resource shown to students points at a key here.
// Format: APA-style citation + URL. "n.d." = vendor documentation without a publication date.
// Links were checked on 2026-12-08 unless marked unverified:true.
const MS = (title, slug) => ({ cite: `Microsoft. (n.d.). ${title}. Microsoft Support.`, url: `https://support.microsoft.com/en-us/excel/${slug}`, kind: 'Excel docs' });
const MW = (title, path) => ({ cite: `The MathWorks, Inc. (n.d.). ${title}. MATLAB Documentation.`, url: `https://www.mathworks.com/help/${path}`, kind: 'MATLAB docs' });
const NIST = (section, path) => ({ cite: `NIST/SEMATECH. (2012). ${section}. In e-Handbook of Statistical Methods. National Institute of Standards and Technology.`, url: `https://www.itl.nist.gov/div898/handbook/${path}`, kind: 'Open reference' });

window.SOURCES = {
  // ---------- Open textbooks and references ----------
  openintro: { cite: 'Diez, D. M., Çetinkaya-Rundel, M., & Barr, C. D. (2019). OpenIntro Statistics (4th ed.). OpenIntro. Free PDF, CC BY-SA.', url: 'https://www.openintro.org/book/os/', kind: 'Open textbook' },
  nist: NIST('Home', ''),
  nist_quant: NIST('1.3.5. Quantitative techniques', 'eda/section3/eda35.htm'),
  nist_hist: NIST('1.3.3.14. Histogram', 'eda/section3/histogra.htm'),
  nist_box: NIST('1.3.3.7. Box plot', 'eda/section3/boxplot.htm'),
  nist_fit: NIST('4.4.4. How can I tell if a model fits my data?', 'pmd/section4/pmd44.htm'),
  nist_ci: NIST('7.1.4. What are confidence intervals?', 'prc/section1/prc14.htm'),
  nist_tn1297: { cite: 'Taylor, B. N., & Kuyatt, C. E. (1994). Guidelines for evaluating and expressing the uncertainty of NIST measurement results (NIST Technical Note 1297). National Institute of Standards and Technology.', url: 'https://www.nist.gov/pml/nist-technical-note-1297', kind: 'Standard' },
  mit1806: { cite: 'Strang, G. (2010). 18.06 Linear Algebra, Spring 2010 [Course materials]. MIT OpenCourseWare. CC BY-NC-SA.', url: 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/', kind: 'Open course' },
  onramp: { cite: 'The MathWorks, Inc. (n.d.). MATLAB Onramp [Self-paced online course]. MATLAB Academy.', url: 'https://matlabacademy.mathworks.com/details/matlab-onramp/gettingstarted', kind: 'Self-paced course' },

  // ---------- Textbooks (library / bookstore) ----------
  chapra: { cite: 'Chapra, S. C. (2022). Applied numerical methods with MATLAB for engineers and scientists (5th ed.). McGraw-Hill.', url: 'https://www.mathworks.com/academia/books/applied-numerical-methods-with-matlab-for-engineers-and-scientists-chapra.html', kind: 'Textbook' },
  attaway: { cite: 'Attaway, S. (2022). MATLAB: A practical introduction to programming and problem solving (6th ed.). Butterworth-Heinemann.', url: 'https://www.mathworks.com/academia/books/matlab-attaway.html', kind: 'Textbook' },
  montgomery: { cite: 'Montgomery, D. C., & Runger, G. C. (2018). Applied statistics and probability for engineers (7th ed.). Wiley.', url: 'https://www.wileyplus.com/montgomery-applied-stats-7e/', kind: 'Textbook' },

  // ---------- Journal articles ----------
  broman: { cite: 'Broman, K. W., & Woo, K. H. (2018). Data organization in spreadsheets. The American Statistician, 72(1), 2–10.', url: 'https://doi.org/10.1080/00031305.2017.1375989', kind: 'Article' },
  wickham: { cite: 'Wickham, H. (2014). Tidy data. Journal of Statistical Software, 59(10), 1–23.', url: 'https://doi.org/10.18637/jss.v059.i10', kind: 'Article (open access)' },
  rougier: { cite: 'Rougier, N. P., Droettboom, M., & Bourne, P. E. (2014). Ten simple rules for better figures. PLOS Computational Biology, 10(9), e1003833.', url: 'https://doi.org/10.1371/journal.pcbi.1003833', kind: 'Article (open access)' },
  wilson: { cite: 'Wilson, G., Bryan, J., Cranston, K., Kitzes, J., Nederbragt, L., & Teal, T. K. (2017). Good enough practices in scientific computing. PLOS Computational Biology, 13(6), e1005510.', url: 'https://doi.org/10.1371/journal.pcbi.1005510', kind: 'Article (open access)' },
  altman: { cite: 'Altman, D. G., & Bland, J. M. (1994). Diagnostic tests 1: Sensitivity and specificity. BMJ, 308(6943), 1552.', url: 'https://doi.org/10.1136/bmj.308.6943.1552', kind: 'Article' },
  asa_p: { cite: 'Wasserstein, R. L., & Lazar, N. A. (2016). The ASA statement on p-values: Context, process, and purpose. The American Statistician, 70(2), 129–133.', url: 'https://doi.org/10.1080/00031305.2016.1154108', kind: 'Article (open access)' },
  wing: { cite: 'Wing, J. M. (2006). Computational thinking. Communications of the ACM, 49(3), 33–35.', url: 'https://doi.org/10.1145/1118178.1118215', kind: 'Article' },

  // ---------- Microsoft Excel documentation ----------
  ms_refs: MS('Switch between relative, absolute, and mixed references', 'switch-between-relative-absolute-and-mixed-references'),
  ms_formulas: MS('Overview of formulas in Excel', 'overview-of-formulas-in-excel'),
  ms_precedence: MS('Calculation operators and precedence in Excel', 'calculation-operators-and-precedence-in-excel'),
  ms_byfunc: MS('Excel functions (by category)', 'excel-functions-by-category'),
  ms_if: MS('IF function', 'functions/if-function'),
  ms_ifandor: MS('Using IF with AND, OR, and NOT functions in Excel', 'using-if-with-and-or-and-not-functions-in-excel'),
  ms_tables: MS('Overview of Excel tables', 'overview-of-excel-tables'),
  ms_filter: MS('Filter data in a range or table in Excel', 'get-started/filter-data-in-a-range-or-table-in-excel'),
  ms_trend: { cite: 'Microsoft. (n.d.). Add a trend or moving average line to a chart. Microsoft Support.', url: 'https://support.microsoft.com/en-us/office/excelexp/add-a-trend-or-moving-average-line-to-a-chart', kind: 'Excel docs' },
  ms_chart: MS('Create a chart from start to finish', 'get-started/create-a-chart-from-start-to-finish'),
  ms_sort: MS('Sort data in a range or table in Excel', 'sort-data-in-a-range-or-table-in-excel'),
  ms_mmult: MS('MMULT function', 'functions/mmult-function'),
  ms_powerquery: MS('About Power Query in Excel', 'about-power-query-in-excel'),
  ms_pivot: MS('Create a PivotTable to analyze worksheet data', 'get-started/create-a-pivottable-to-analyze-worksheet-data'),
  ms_xlookup: MS('XLOOKUP function', 'functions/xlookup-function'),
  ms_goalseek: MS('Use Goal Seek to find the result you want by adjusting an input value', 'use-goal-seek-to-find-the-result-you-want-by-adjusting-an-input-value'),
  ms_datatable: { cite: 'Microsoft. (n.d.). Calculate multiple results by using a data table. Microsoft Support.', url: 'https://support.microsoft.com/en-gb/excel/calculate-multiple-results-by-using-a-data-table', kind: 'Excel docs' },
  ms_solver: MS('Define and solve a problem by using Solver', 'define-and-solve-a-problem-by-using-solver'),

  // ---------- MATLAB documentation ----------
  mw_desktop: MW('Desktop basics', 'matlab/learn_matlab/desktop.html'),
  mw_live: MW('Live scripts and functions', 'matlab/live-scripts-and-functions.html'),
  mw_classes: MW('Fundamental MATLAB classes', 'matlab/matlab_prog/fundamental-matlab-classes.html'),
  mw_precedence: MW('Operator precedence', 'matlab/matlab_prog/operator-precedence.html'),
  mw_linspace: MW('linspace', 'matlab/ref/linspace.html'),
  mw_indexing: MW('Array indexing', 'matlab/math/array-indexing.html'),
  mw_arraymatrix: MW('Array vs. matrix operations', 'matlab/matlab_prog/array-vs-matrix-operations.html'),
  mw_if: MW('if, elseif, else', 'matlab/ref/if.html'),
  mw_for: MW('for loop', 'matlab/ref/for.html'),
  mw_while: MW('while loop', 'matlab/ref/while.html'),
  mw_function: MW('function: Declare function name, inputs, and outputs', 'matlab/ref/function.html'),
  mw_symbolic: MW('Symbolic Math Toolbox', 'symbolic/'),
  mw_solve: MW('solve: Equations and systems solver', 'symbolic/sym.solve.html'),
  mw_plot: MW('plot: 2-D line plot', 'matlab/ref/plot.html'),
  mw_tiled: MW('tiledlayout: Create tiled chart layout', 'matlab/ref/tiledlayout.html'),
  mw_surf: MW('surf: Surface plot', 'matlab/ref/surf.html'),
  mw_export: MW('exportgraphics: Save plot or graphics content to file', 'matlab/ref/exportgraphics.html'),
  mw_readtable: MW('readtable: Create table from file', 'matlab/ref/readtable.html'),
  mw_readmatrix: MW('readmatrix: Read matrix from file', 'matlab/ref/readmatrix.html'),
  mw_tables: MW('Tables', 'matlab/tables.html'),
  mw_rmmissing: MW('rmmissing: Remove missing entries', 'matlab/ref/rmmissing.html'),
  mw_isoutlier: MW('isoutlier: Find outliers in data', 'matlab/ref/isoutlier.html'),
  mw_stats: MW('Statistics and Machine Learning Toolbox', 'stats/'),
  mw_ttest: MW('ttest: One-sample and paired-sample t-test', 'stats/ttest.html'),
  mw_fitlm: MW('fitlm: Fit linear regression model', 'stats/fitlm.html'),
  mw_polyfit: MW('polyfit: Polynomial curve fitting', 'matlab/ref/polyfit.html'),
  mw_polyval: MW('polyval: Polynomial evaluation', 'matlab/ref/polyval.html'),
  mw_fzero: MW('fzero: Root of nonlinear function', 'matlab/ref/fzero.html'),
  mw_ode45: MW('ode45: Solve nonstiff differential equations', 'matlab/ref/ode45.html'),
  mw_trapz: MW('trapz: Trapezoidal numerical integration', 'matlab/ref/trapz.html'),
  mw_histogram: MW('histogram: Histogram plot', 'matlab/ref/histogram.html'),
};
