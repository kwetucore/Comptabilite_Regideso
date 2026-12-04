package cd.regideso.goma.repo;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;

final class Jdbc {

    private Jdbc() {
    }

    static Instant instant(ResultSet rs, String column) throws SQLException {
        var value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    static LocalDate date(ResultSet rs, String column) throws SQLException {
        var value = rs.getDate(column);
        return value == null ? null : value.toLocalDate();
    }

    static Instant instant(ResultSet rs, int index) throws SQLException {
        var value = rs.getTimestamp(index);
        return value == null ? null : value.toInstant();
    }

    static LocalDate date(ResultSet rs, int index) throws SQLException {
        var value = rs.getDate(index);
        return value == null ? null : value.toLocalDate();
    }

    static String period(Integer year, Integer month) {
        if (year == null || month == null) {
            return null;
        }
        return String.format("%04d-%02d", year, month);
    }

    static String periodKey(int year, int month) {
        return String.format("%04d%02d", year, month);
    }
}
