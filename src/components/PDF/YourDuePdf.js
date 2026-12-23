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
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 10,
        textAlign: 'center',
    },
    metaRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
        gap: 8,
    },
    metaItem: {
        flexGrow: 1,
        flexBasis: 0,
    },
    metaLabel: {
        fontSize: 8,
        color: '#616161',
        marginBottom: 2,
    },
    metaValue: {
        fontSize: 10,
        fontWeight: 'bold',
        color: '#212121',
    },
});

const YourDuePdf = ({
    rows = [],
    totals = {},
    groupName = '',
    groupAmount = '',
    startDate = '',
    companyData = {},
}) => {
    const safeRows = Array.isArray(rows) ? rows : [];
    const tableData = [
        ...safeRows,
        {
            auct_date: 'Total',
            due_no: '',
            name: '',
            total: totals.total ?? 0,
            paid: totals.paid ?? 0,
            outstanding: totals.outstanding ?? 0,
        },
    ];

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <PDFHeader companyData={companyData} />
                <Text style={styles.heading}>Your Due</Text>
                <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                        <Text style={styles.metaLabel}>Group name</Text>
                        <Text style={styles.metaValue}>{groupName || 'N/A'}</Text>
                    </View>
                    <View style={styles.metaItem}>
                        <Text style={styles.metaLabel}>Group amount</Text>
                        <Text style={styles.metaValue}>{groupAmount || 'N/A'}</Text>
                    </View>
                    <View style={styles.metaItem}>
                        <Text style={styles.metaLabel}>Start Date</Text>
                        <Text style={styles.metaValue}>{startDate || 'N/A'}</Text>
                    </View>
                </View>
                <PDFTable
                    heading=""
                    tableHeaders={[
                        { title: 'Auction date', value: 'auct_date', flex: 1.2 },
                        { title: 'Due no', value: 'due_no', flex: 0.8 },
                        { title: 'Name', value: 'name', flex: 1.6 },
                        { title: 'Total', value: 'total', flex: 1, align: 'right' },
                        { title: 'Paid', value: 'paid', flex: 1, align: 'right' },
                        { title: 'Outstanding', value: 'outstanding', flex: 1.1, align: 'right' },
                    ]}
                    data={tableData}
                />
            </Page>
        </Document>
    );
};

export default YourDuePdf;
