set(vector_header "${CMAKE_CURRENT_BINARY_DIR}/generated/vectors.h")
get_filename_component(repo_root "${CMAKE_CURRENT_LIST_DIR}/../../../.." ABSOLUTE)
execute_process(COMMAND "${PYTHON}" "${repo_root}/scripts/generate-bs-vectors.py" "${vector_header}"
                COMMAND_ERROR_IS_FATAL ANY)
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS
             "${repo_root}/scripts/generate-bs-vectors.py"
             "${repo_root}/firmware/vendor/c5vrx/d32.bsasm"
             "${repo_root}/firmware/vendor/c5vrx/provenance.json")
idf_component_register(SRCS "main.c" INCLUDE_DIRS "${CMAKE_CURRENT_BINARY_DIR}/generated"
                       PRIV_REQUIRES esp_driver_bitscrambler esp_driver_usb_serial_jtag esp_timer)
target_bitscrambler_add_src("../../../vendor/c5vrx/d32.bsasm")
