import React from 'react';
import { Document, Page, View, Text, StyleSheet } from '@react-pdf/renderer';
import PDFTable from './PDFTable';
import PDFHeader from './PDFHeader';
import { PDF_UNICODE_FONT, registerPdfUnicodeFont } from './registerPdfUnicodeFont';

registerPdfUnicodeFont();

const styles = StyleSheet.create({
    page: {
        paddingTop: 28,
        paddingBottom: 36,
        paddingHorizontal: 28,
        boxSizing: 'border-box',
        fontFamily: PDF_UNICODE_FONT,
    },
    heading: {
        fontSize: 20,
        fontWeight: "bold",
        marginBottom: 10,
        textAlign: "center",
    },
    groupName: {
        fontSize: 11,
        marginBottom: 8,
        textAlign: "center",
    },
    logo: {
        width: '20%',
        padding: 10,
    },
});



const Mypdf = ({
    tableData,
    tableHeaders,
    heading,
    companyData = {},
    groupName = '',
    orientation = 'portrait',
    sections,
}) => {
    // Add safety checks for required props
    const safeTableData = Array.isArray(tableData) ? tableData : [];
    const safeTableHeaders = Array.isArray(tableHeaders) ? tableHeaders : [];
    const safeHeading = heading || "Report";
    const safeCompanyData = companyData || {};
    const safeGroupName = String(groupName || '').trim();
    const safeSections = Array.isArray(sections) && sections.length
        ? sections
        : [{ heading: safeHeading, tableHeaders: safeTableHeaders, tableData: safeTableData }];

    return (
        <Document>
            <Page size="A4" orientation={orientation === 'landscape' ? 'landscape' : 'portrait'} style={styles.page}>
                <PDFHeader companyData={safeCompanyData} />
                {safeGroupName ? (
                    <Text style={styles.groupName}>Group: {safeGroupName}</Text>
                ) : null}
                {safeSections.map((section, index) => (
                    <View key={`${section?.heading || 'section'}-${index}`}>
                        <PDFTable
                            tableHeaders={Array.isArray(section?.tableHeaders) ? section.tableHeaders : []}
                            data={Array.isArray(section?.tableData) ? section.tableData : []}
                            heading={section?.heading || safeHeading}
                        />
                    </View>
                ))}
            </Page>
        </Document>
    );
};

export default Mypdf;
