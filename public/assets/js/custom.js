$.widget.bridge('uibutton', $.ui.button)

function ajaxCall() {
    this.send = function (data, url, method, success, type) {
        type = 'json';
        var successRes = function (data) {
            success(data);
        }
        var errorRes = function (xhr, ajaxOptions, thrownError) {
            console.log(thrownError + "\r\n" + xhr.statusText + "\r\n" + xhr.responseText);
        }
        jQuery.ajax({
            url: url,
            type: method,
            data: data,
            success: successRes,
            error: errorRes,
            dataType: type,
            timeout: 60000
        });
    }
}

$(document).ready(function () {
    // Set CSRF token for all ajax requests
    $.ajaxSetup({
        headers: {
            'X-CSRF-TOKEN': $('meta[name="csrf-token"]').attr('content')
        }
    });

    // Load countries on page load
    if ($('.countries').length) getCountries();

    // Event listener for country dropdown
    $('.countries').on('change', function () {
        var countryId = $(this).find(':selected').data('id');
        if (countryId) {
            getStates(countryId);
        }
    });

    // Event listener for state dropdown
    $('.states').on('change', function () {
        var stateId = $(this).find(':selected').data('id');
        if (stateId) {
            getCities(stateId);
        }
    });
});

// Get Countries
function getCountries() {
    $.post('/get-countries', {}, function (data) {
        $('.countries').html('<option value="">Select Country</option>');
        $.each(data.result, function (key, val) {
            $('.countries').append(`<option value="${val.name}" data-id="${val.id}">${val.name}</option>`);
        });
    });
}

// Get States
function getStates(countryId) {
    $('.states').html('<option value="">Please wait...</option>');
    $('.cities').html('<option value="">Select City</option>');
    $.post('/get-states', { countryId: countryId }, function (data) {
        $('.states').html('<option value="">Select State</option>');
        $.each(data.result, function (key, val) {
            $('.states').append(`<option value="${val.name}" data-id="${val.id}">${val.name}</option>`);
        });
    });
}

// Get Cities
function getCities(stateId) {
    $('.cities').html('<option value="">Please wait...</option>');
    $.post('/get-cities', { stateId: stateId }, function (data) {
        $('.cities').html('<option value="">Select City</option>');
        $.each(data.result, function (key, val) {
            $('.cities').append(`<option value="${val.name}">${val.name}</option>`);
        });
    });
}

$('button#DeleteRow').css('display', 'none');

$(function () {
    $('.text-editor').summernote({
        toolbar: [
            ['style', ['bold', 'italic', 'underline', 'clear']],
            ['font', ['strikethrough', 'superscript', 'subscript']],
            ['fontsize', ['fontsize']],
            ['color', ['color']],
            ['para', ['ul', 'ol', 'paragraph']],
            ['height', ['height']],
            ['table', ['table']],
            ['insert', ['link', 'picture', 'video']],
            ['view', ['fullscreen', 'codeview', 'help']],
        ],
        height: 200,
    });

    $('button#DeleteRow').hide();
});

function createDataTable(table_id, jsonData, cols, ord = 0, options = {}) {
    const { reuse = false, ...tableOptions } = options;
    const rows = Array.isArray(jsonData) ? jsonData : [];
    if ($.fn.dataTable.isDataTable('#' + table_id)) {
        if (reuse) {
            const table = $('#' + table_id).DataTable();
            table.clear();
            table.rows.add(rows);
            table.draw();
            return;
        }
        $('#' + table_id).DataTable().clear().destroy();
    }
    if (rows.length > 0 || reuse) {
        $('#' + table_id).DataTable({
            data: rows,
            columns: cols,
            order: [
                [ord, 'desc']
            ],
            paging: true,
            lengthChange: true,
            searching: true,
            ordering: true,
            info: true,
            autoWidth: false,
            responsive: true,
            dom: 'Bfrtip',
            buttons: [
                { extend: 'csv', className: 'btn-sm table-export-button' },
                { extend: 'pdf', className: 'btn-sm table-export-button' }
            ],
            columnDefs: [{
                targets: 0,
                className: "text-left"
            }],
            ...tableOptions
        });
    } else {
        $('#' + table_id).DataTable({
            paging: false,
            lengthChange: false,
            searching: false,
            ordering: false,
            info: false,
            autoWidth: false,
            responsive: true,
        });
    }
}

const tableLoadStates = new WeakMap();

function beginTableLoad(target) {
    if (!target) return () => {};
    const host = target.tagName === 'TABLE' ? (target.closest('.card-body') || target.parentElement) : target;
    let state = tableLoadStates.get(host);
    if (!state) {
        state = { pending: 0, failed: false };
        tableLoadStates.set(host, state);
    }
    if (state.pending === 0) {
        state.failed = false;
        host.querySelectorAll('.table-load-error').forEach(element => element.remove());
        const loader = document.createElement('div');
        loader.className = 'table-loading-indicator';
        loader.setAttribute('role', 'status');
        loader.innerHTML = '<span class="table-loading-spinner" aria-hidden="true"></span><span>Loading records…</span>';
        host.append(loader);
        state.loader = loader;
        host.classList.add('is-table-loading');
        host.setAttribute('aria-busy', 'true');
    }
    state.pending++;
    let finished = false;
    return (failed = false) => {
        if (finished) return;
        finished = true;
        state.failed = state.failed || failed;
        if (--state.pending > 0) return;
        state.loader.remove();
        host.classList.remove('is-table-loading');
        host.setAttribute('aria-busy', 'false');
        if (state.failed) {
            const error = document.createElement('p');
            error.className = 'table-load-error';
            error.setAttribute('role', 'alert');
            error.textContent = 'Records could not be loaded. Please try again or refresh the page.';
            host.prepend(error);
        }
    };
}

// Admin's user table loads as an HTML fragment rather than through ajaxCallData.
$.ajaxPrefilter((options, originalOptions, xhr) => {
    const path = new URL(options.url, window.location.href).pathname.replace(/\/$/, '');
    if (path.endsWith('/admin/list_data')) {
        const finish = beginTableLoad(document.querySelector('.data_container'));
        xhr.always(() => setTimeout(() => finish(xhr.status < 200 || xhr.status >= 300), 0));
    }
});

function ajaxCallData(url, param, method) {
    const finish = beginTableLoad(document.getElementById('example1'));
    return new Promise((resolve, reject) => {
        $.ajax({
            type: method,
            url: url,
            data: param,
            complete: function (xhr, status) {
                // Let the promise's table-rendering callback finish first.
                setTimeout(() => finish(!['success', 'notmodified', 'nocontent'].includes(status)), 0);
            },
            success: resolve,
            error: reject
        });
    });
}

function notifyAlert(message, color) {
    $('#toastsContainerTopRight').html(`
    <div class="toast bg-${color} fade show" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-body">${message}</div>
    </div>
`);
    setTimeout(() => {
        $('#toastsContainerTopRight').html('');
    }, 2000);
}

function isJSON(str) {
    if (typeof str === "boolean") return false;
    try {
        JSON.parse(str);
    } catch (e) {
        return false;
    }
    return true;
}

const redirect = (location) => {
    window.location.href = "{{ url('/') }}/" + location;
};
